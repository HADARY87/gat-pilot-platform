# Final Closure Audit Script (Windows PowerShell 5.1, UTF-8 no BOM, LF)
$ErrorActionPreference = 'Continue'
$BaseUrl = 'https://alsafwa-platform.alsafwa-platform.workers.dev'

Write-Host '=== 1. ESLint Check (npm run lint:eslint) ===' -ForegroundColor Cyan
npm run lint:eslint
$eslintExit = $LASTEXITCODE

Write-Host '=== 2. Unit Tests (npm run test) ===' -ForegroundColor Cyan
npm run test
$testExit = $LASTEXITCODE

Write-Host '=== 3. Typecheck & Production Build (npm run verify) ===' -ForegroundColor Cyan
npm run verify
$verifyExit = $LASTEXITCODE

Write-Host '=== 4. Live Production Headers Audit ===' -ForegroundColor Cyan
$endpoints = @('/', '/report/expired-test-token', '/media/healthcheck.mp3')
$headerResults = @()

foreach ($ep in $endpoints) {
  $target = "$BaseUrl$ep"
  try {
    $resp = Invoke-WebRequest -Uri $target -Method Head -UseBasicParsing -TimeoutSec 15 -ErrorAction Stop
    $status = [int]$resp.StatusCode
    $csp = $resp.Headers['Content-Security-Policy']
    $acceptRanges = $resp.Headers['Accept-Ranges']
    $cacheControl = $resp.Headers['Cache-Control']
    $headerResults += [PSCustomObject]@{
      Endpoint = $ep
      Status = $status
      HasCSP = [bool]$csp
      AcceptRanges = if ($acceptRanges) { $acceptRanges } else { '-' }
      CacheControl = if ($cacheControl) { $cacheControl } else { '-' }
    }
  } catch {
    $webResp = $_.Exception.Response
    $status = if ($webResp) { [int]$webResp.StatusCode } else { 0 }
    $csp = if ($webResp) { $webResp.Headers['Content-Security-Policy'] } else { $null }
    $acceptRanges = if ($webResp) { $webResp.Headers['Accept-Ranges'] } else { $null }
    $cacheControl = if ($webResp) { $webResp.Headers['Cache-Control'] } else { $null }
    $headerResults += [PSCustomObject]@{
      Endpoint = $ep
      Status = $status
      HasCSP = [bool]$csp
      AcceptRanges = if ($acceptRanges) { $acceptRanges } else { '-' }
      CacheControl = if ($cacheControl) { $cacheControl } else { '-' }
    }
  }
}
$headerResults | Format-Table -AutoSize

Write-Host '=== 5. Quick k6 Load Test (15s, MAX_VUS=10) ===' -ForegroundColor Cyan
$k6Cmd = Get-Command k6 -ErrorAction SilentlyContinue
$k6Exit = 0
if ($k6Cmd) {
  $env:TARGET_URL = $BaseUrl
  $env:MAX_VUS = '10'
  k6 run --duration 15s scripts/load-test.k6.js
  $k6Exit = $LASTEXITCODE
} else {
  Write-Host 'k6 not installed locally; skipping load test.' -ForegroundColor Yellow
}

Write-Host '=== SUMMARY REPORT ===' -ForegroundColor Green
Write-Host ("ESLint ExitCode : {0}" -f $eslintExit)
Write-Host ("Tests  ExitCode : {0}" -f $testExit)
Write-Host ("Verify ExitCode : {0}" -f $verifyExit)
Write-Host ("k6     ExitCode : {0}" -f $k6Exit)
