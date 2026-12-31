param(
    [string]$LessonId = "",
    [double]$Scale = 0.75,
    [int]$Crf = 24
)

$ErrorActionPreference = "Stop"
Set-Location "D:\gat-pilot-platform\video-factory"

$compositorDir = "D:\gat-pilot-platform\video-factory\node_modules\@remotion\compositor-win32-x64-msvc"
$ffmpegPath = Join-Path $compositorDir "ffmpeg.exe"
$ffprobePath = Join-Path $compositorDir "ffprobe.exe"
$venvPy = ".\.venv-manim\Scripts\python.exe"

$files = if ($LessonId) {
    Get-Item ".\lessons\$LessonId.json"
} else {
    Get-ChildItem ".\lessons\*.json" | Where-Object { $_.Name -ne "01-math-derivative.json" } | Sort-Object Name
}

foreach ($f in $files) {
    $j = Get-Content $f.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
    Write-Host "`n[CHECK] Validating $($j.id)..." -ForegroundColor Yellow

    $s0 = $j.stations[0]
    if (-not $s0 -or $s0.type -ne "visual" -or (-not $s0.introVideo -and -not $s0.visualId)) {
        throw "BLOCKED: $($j.id) fails Factory Rule 1 (Station 1 must be visual with introVideo or visualId)."
    }
    if ($s0.introVideo) {
        $introFull = Join-Path ".\public" $s0.introVideo
        if (-not (Test-Path $introFull)) { throw "BLOCKED: Missing cached intro video $introFull" }
    }
    $audioFull = Join-Path ".\public" $j.audioFile
    if (-not (Test-Path $audioFull)) { throw "BLOCKED: Missing audio file $audioFull" }

    $outMp4 = Join-Path (Get-Location) "out\$($j.id).mp4"
    $tmpMux = Join-Path (Get-Location) "out\$($j.id).mux.mp4"
    $tmpWav = Join-Path (Get-Location) "out\$($j.id).limited.wav"

    Write-Host "[OK] Gate passed. Rendering $($j.id).mp4 ..." -ForegroundColor Cyan
    npx remotion render src/engine-index.tsx WhiteboardLesson "out/$($j.id).mp4" --props="./lessons/$($f.Name)" --scale=$Scale --crf=$Crf --concurrency=4
    if ($LASTEXITCODE -ne 0) { throw "Remotion render failed for $($j.id)." }

    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = "Continue"

    $vidDur = (& $ffprobePath -v error -select_streams v:0 -show_entries stream=duration -of default=nk=1:nw=1 $outMp4 | Select-Object -First 1)
    if ($vidDur) { $vidDur = $vidDur.Trim() }
    if (-not $vidDur -or $vidDur -eq "N/A") {
        $vidDur = (& $ffprobePath -v error -show_entries format=duration -of default=nk=1:nw=1 $outMp4 | Select-Object -First 1).Trim()
    }

    $rawOut = (& $ffmpegPath -hide_banner -i $audioFull -vn -af "aformat=channel_layouts=mono,loudnorm=I=-14.93:TP=-1.8:LRA=11:print_format=json" -f null NUL 2>&1 | ForEach-Object { $_.ToString() }) -join "`n"
    if ($rawOut -match '(?s)\{[^{}]*"input_i"[^{}]*\}') {
        $rawM = $Matches[0] | ConvertFrom-Json
        $rawI = [double]::Parse($rawM.input_i, [System.Globalization.CultureInfo]::InvariantCulture)
        $rawTp = [double]::Parse($rawM.input_tp, [System.Globalization.CultureInfo]::InvariantCulture)
        $needLimit = (($rawI + 7.89) -gt -1.8 -or $rawTp -gt -3.5) -and (Test-Path $venvPy) -and (Test-Path ".\scripts\soft_limit.py")

        if ($needLimit) {
            $preGain = [Math]::Max(0.0, [Math]::Round(-14.93 - $rawI, 2))
            $preGainStr = $preGain.ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture)
            & $venvPy ".\scripts\soft_limit.py" $audioFull $tmpWav $preGainStr "-5.0"
            $audioInput = $tmpWav
        } else {
            $audioInput = $audioFull
        }

        $mOut = (& $ffmpegPath -hide_banner -i $audioInput -vn -af "aformat=channel_layouts=mono,loudnorm=I=-14.93:TP=-1.8:LRA=11:print_format=json" -f null NUL 2>&1 | ForEach-Object { $_.ToString() }) -join "`n"
        if ($mOut -match '(?s)\{[^{}]*"input_i"[^{}]*\}') {
            $m = $Matches[0] | ConvertFrom-Json
            $af = "aformat=channel_layouts=mono,loudnorm=I=-14.93:TP=-1.8:LRA=11:measured_I=$($m.input_i):measured_TP=$($m.input_tp):measured_LRA=$($m.input_lra):measured_thresh=$($m.input_thresh):offset=$($m.target_offset):linear=true:print_format=summary,aresample=48000,apad"
            & $ffmpegPath -y -hide_banner -i $outMp4 -i $audioInput -map 0:v:0 -map 1:a:0 -c:v copy -af $af -ar 48000 -ac 1 -c:a aac -b:a 128k -t $vidDur -movflags +faststart $tmpMux
            if ($LASTEXITCODE -eq 0 -and (Test-Path $tmpMux)) {
                Move-Item -Force $tmpMux $outMp4
            }
        }
        Remove-Item -Force $tmpWav -ErrorAction SilentlyContinue
    }

    Write-Host "[VERIFY] Metadata & loudness:" -ForegroundColor DarkCyan
    & $ffprobePath -v error -show_entries stream=codec_type,width,height,r_frame_rate,sample_rate,channels -show_entries format=duration -of compact $outMp4
    & $ffmpegPath -hide_banner -i $outMp4 -vn -af "loudnorm=I=-14.93:TP=-1.8:LRA=11:print_format=json" -f null NUL 2>&1 | Select-String "input_i|input_tp|input_lra"
    $ErrorActionPreference = $prevPref
}

Write-Host "`n[DONE] Factory batch completed." -ForegroundColor Green