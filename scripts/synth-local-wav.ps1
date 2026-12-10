param(
  [Parameter(Mandatory = $true)][string]$InputJson,
  [Parameter(Mandatory = $true)][string]$OutDir
)

Add-Type -AssemblyName System.Speech
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$resolvedInput = [System.IO.Path]::GetFullPath($InputJson)
$resolvedOutDir = [System.IO.Path]::GetFullPath($OutDir)
[System.IO.Directory]::SetCurrentDirectory([System.IO.Path]::GetDirectoryName($resolvedOutDir))

if (-not (Test-Path -Path $resolvedOutDir)) {
  New-Item -ItemType Directory -Path $resolvedOutDir -Force | Out-Null
}

$items = Get-Content -Path $resolvedInput -Raw -Encoding UTF8 | ConvertFrom-Json

$maleVoice = "Microsoft David Desktop"
$femaleVoice = "Microsoft Zira Desktop"

function Split-ScriptTurns([string]$script) {
  $clean = ($script -replace '\s*\(Item\s*\d+\)\s*$', '') -replace '\s+', ' '
  $clean = $clean.Trim()
  if ([string]::IsNullOrWhiteSpace($clean)) { return @() }

  $pattern = '(?:^|\s)(Man|Woman|Speaker\s*A|Speaker\s*B|Person\s*A|Person\s*B|Colleague\s*A|Colleague\s*B|Professor|Librarian|Guide|Instructor|Announcer|Customer|Representative)\s*:\s*'
  $matches = [System.Text.RegularExpressions.Regex]::Matches($clean, $pattern, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)

  if ($matches.Count -lt 2) {
    $firstPart = $clean.Substring(0, [Math]::Min(45, $clean.Length))
    $isFemale = [System.Text.RegularExpressions.Regex]::IsMatch($firstPart, '\b(woman|female|sarah|she|her)\b', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    $singleText = [System.Text.RegularExpressions.Regex]::Replace($clean, "^$pattern", '', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase).Trim()
    if ([string]::IsNullOrWhiteSpace($singleText)) { $singleText = $clean }
    return @(@{
      Voice = $(if ($isFemale) { $femaleVoice } else { $maleVoice })
      Text  = $singleText
    })
  }

  $turns = @()
  for ($i = 0; $i -lt $matches.Count; $i++) {
    $m = $matches[$i]
    $start = $m.Index + $m.Length
    $end = if ($i + 1 -lt $matches.Count) { $matches[$i + 1].Index } else { $clean.Length }
    if ($end -le $start) { continue }

    $label = $m.Groups[1].Value.ToLowerInvariant()
    $seg = $clean.Substring($start, $end - $start).Trim(" `t`r`n`"'")
    if ([string]::IsNullOrWhiteSpace($seg)) { continue }

    $voice = $maleVoice
    if ($label -like "*woman*" -or $label -like "*b" -or $label -like "*librarian*") {
      $voice = $femaleVoice
    } elseif ($label -like "*a") {
      $voice = $maleVoice
    }

    $turns += @{
      Voice = $voice
      Text  = $seg
    }
  }

  if ($turns.Count -eq 0) {
    return @(@{ Voice = $maleVoice; Text = $clean })
  }
  return $turns
}

$ok = 0
$fail = 0

foreach ($item in $items) {
  $id = [string]$item.id
  $scriptText = [string]$item.listening_script
  $outFile = Join-Path $resolvedOutDir "$id.wav"

  try {
    if ((Test-Path -Path $outFile) -and ((Get-Item -Path $outFile).Length -gt 44)) {
      $ok++
      Write-Output "[SKIP_EXISTS] $id -> $outFile"
      continue
    }

    $turns = Split-ScriptTurns $scriptText
    if ($turns.Count -eq 0) {
      throw "Empty turns after parsing script"
    }

    $tempParts = @()
    $idx = 0
    foreach ($t in $turns) {
      $idx++
      $partPath = Join-Path $resolvedOutDir "$id.part$idx.wav"
      $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
      $synth.Rate = -1
      $synth.Volume = 100
      $synth.SelectVoice($t.Voice)
      $synth.SetOutputToWaveFile($partPath)
      $synth.Speak($t.Text)
      $synth.SetOutputToNull()
      $synth.Dispose()

      if (-not (Test-Path -Path $partPath) -or ((Get-Item -Path $partPath).Length -le 44)) {
        throw "Failed to synthesize part $idx"
      }
      $tempParts += $partPath
    }

    if ($tempParts.Count -eq 1) {
      Move-Item -Path $tempParts[0] -Destination $outFile -Force
    } else {
      $pcmChunks = New-Object System.Collections.Generic.List[byte[]]
      $waveFormatBytes = $null
      foreach ($p in $tempParts) {
        $bytes = [System.IO.File]::ReadAllBytes($p)
        if ($null -eq $waveFormatBytes -and $bytes.Length -gt 44) {
          $waveFormatBytes = $bytes[12..35]
        }
        if ($bytes.Length -gt 44) {
          $dataLen = $bytes.Length - 44
          $pcm = New-Object byte[] $dataLen
          [Array]::Copy($bytes, 44, $pcm, 0, $dataLen)
          $pcmChunks.Add($pcm) | Out-Null
        }
        Remove-Item -Path $p -Force -ErrorAction SilentlyContinue
      }

      $totalPcmLen = 0
      foreach ($c in $pcmChunks) { $totalPcmLen += $c.Length }

      $ms = New-Object System.IO.MemoryStream
      $bw = New-Object System.IO.BinaryWriter($ms)
      $bw.Write([System.Text.Encoding]::ASCII.GetBytes("RIFF"))
      $bw.Write([int](36 + $totalPcmLen))
      $bw.Write([System.Text.Encoding]::ASCII.GetBytes("WAVE"))
      $bw.Write($waveFormatBytes)
      $bw.Write([System.Text.Encoding]::ASCII.GetBytes("data"))
      $bw.Write([int]$totalPcmLen)
      foreach ($c in $pcmChunks) { $bw.Write($c) }
      $bw.Flush()
      [System.IO.File]::WriteAllBytes($outFile, $ms.ToArray())
      $bw.Dispose()
      $ms.Dispose()
    }

    $ok++
    Write-Output "[OK] $id -> $outFile"
  } catch {
    $fail++
    Write-Warning "[ERR] $id : $($_.Exception.Message)"
  }
}

Write-Output "LOCAL_SYNTH_SUMMARY: ok=$ok, fail=$fail, total=$($items.Count)"
if ($fail -gt 0) { exit 1 }
