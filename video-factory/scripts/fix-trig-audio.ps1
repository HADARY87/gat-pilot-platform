$ErrorActionPreference = "Stop"
Set-Location "D:\gat-pilot-platform\video-factory"

$compositorDir = "D:\gat-pilot-platform\video-factory\node_modules\@remotion\compositor-win32-x64-msvc"
$ffmpegPath = Join-Path $compositorDir "ffmpeg.exe"
$ffprobePath = Join-Path $compositorDir "ffprobe.exe"
$venvPy = (Resolve-Path ".\.venv-manim\Scripts\python.exe").Path
$videoSrc = (Resolve-Path ".\out\03-math-trig.mp4").Path
$audioSrc = (Resolve-Path ".\public\audio\03-math-trig.mp3").Path
$tmpWav = Join-Path (Split-Path $videoSrc) "03-math-trig.limited.wav"
$tmpMp4 = Join-Path (Split-Path $videoSrc) "03-math-trig.exact.mp4"

$ErrorActionPreference = "Continue"
Write-Host "=== Available Audio Filters (subset) ===" -ForegroundColor DarkCyan
& $ffmpegPath -hide_banner -filters 2>&1 | Select-String "limiter|comp|norm|clip|volume|loudnorm|apad|aformat|aresample"
$decoders = (& $ffmpegPath -hide_banner -decoders 2>&1 | ForEach-Object { $_.ToString() }) -join "`n"
if ($decoders -notmatch "pcm_s16le") {
    Write-Host "=== Available Audio Decoders ===" -ForegroundColor Yellow
    (& $ffmpegPath -hide_banner -decoders 2>&1 | Select-String "^\s*A")
    throw "Remotion bundled ffmpeg lacks pcm_s16le decoder."
}

$vidDur = (& $ffprobePath -v error -select_streams v:0 -show_entries stream=duration -of default=nk=1:nw=1 $videoSrc | Select-Object -First 1)
if ($vidDur) { $vidDur = $vidDur.Trim() }
if (-not $vidDur -or $vidDur -eq "N/A") {
    $vidDur = (& $ffprobePath -v error -show_entries format=duration -of default=nk=1:nw=1 $videoSrc | Select-Object -First 1).Trim()
}

$rawOut = (& $ffmpegPath -hide_banner -i $audioSrc -vn -af "aformat=channel_layouts=mono,loudnorm=I=-14.93:TP=-1.8:LRA=11:print_format=json" -f null NUL 2>&1 | ForEach-Object { $_.ToString() }) -join "`n"
if ($rawOut -notmatch '(?s)\{[^{}]*"input_i"[^{}]*\}') {
    Write-Host $rawOut -ForegroundColor Red
    throw "Initial loudnorm measurement failed."
}
$rawM = $Matches[0] | ConvertFrom-Json
$rawI = [double]::Parse($rawM.input_i, [System.Globalization.CultureInfo]::InvariantCulture)
$preGain = [Math]::Max(0.0, [Math]::Round(-14.93 - $rawI, 2))
$preGainStr = $preGain.ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture)
Write-Host "`n[INFO] Raw I: $rawI | Pre-gain: +${preGainStr} dB" -ForegroundColor Cyan

& $venvPy ".\scripts\soft_limit.py" $audioSrc $tmpWav $preGainStr "-5.0"
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $tmpWav)) {
    throw "Python limiter failed (ExitCode: $LASTEXITCODE)."
}

$mOut = (& $ffmpegPath -hide_banner -i $tmpWav -vn -af "loudnorm=I=-14.93:TP=-1.8:LRA=11:print_format=json" -f null NUL 2>&1 | ForEach-Object { $_.ToString() }) -join "`n"
if ($mOut -notmatch '(?s)\{[^{}]*"input_i"[^{}]*\}') {
    Write-Host $mOut -ForegroundColor Red
    throw "Post-limiter loudnorm measurement failed."
}
$m = $Matches[0] | ConvertFrom-Json

$af = "loudnorm=I=-14.93:TP=-1.8:LRA=11:measured_I=$($m.input_i):measured_TP=$($m.input_tp):measured_LRA=$($m.input_lra):measured_thresh=$($m.input_thresh):offset=$($m.target_offset):linear=true:print_format=summary,aresample=48000,apad"
& $ffmpegPath -y -hide_banner -i $videoSrc -i $tmpWav -map 0:v:0 -map 1:a:0 -c:v copy -af $af -ar 48000 -ac 1 -c:a aac -b:a 128k -t $vidDur -movflags +faststart $tmpMp4
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $tmpMp4)) {
    throw "Final mux failed (ExitCode: $LASTEXITCODE)."
}

Move-Item -Force $tmpMp4 $videoSrc
Remove-Item -Force $tmpWav -ErrorAction SilentlyContinue

Write-Host "`n=== Stream Metadata ===" -ForegroundColor Cyan
& $ffprobePath -v error -show_entries stream=codec_type,width,height,r_frame_rate,sample_rate,channels -show_entries format=duration -of compact $videoSrc

Write-Host "`n=== Final Loudness ===" -ForegroundColor Cyan
& $ffmpegPath -hide_banner -i $videoSrc -vn -af "loudnorm=I=-14.93:TP=-1.8:LRA=11:print_format=json" -f null NUL 2>&1 | Select-String "input_i|input_tp|input_lra"