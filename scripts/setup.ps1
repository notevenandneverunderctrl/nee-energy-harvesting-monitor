$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$monitorRunning = $false
try { $monitorRunning = (Invoke-RestMethod 'http://127.0.0.1:8787/api/health' -TimeoutSec 2).ok } catch { }
if ($monitorRunning) { throw 'Close the running monitor with Ctrl+C before running setup. To open it without reinstalling, use start.bat.' }
$runtimeRoot = Join-Path $projectRoot '.runtime'
$nodeRoot = Join-Path $runtimeRoot 'node'
$nodeExe = Join-Path $nodeRoot 'node.exe'
if (-not (Test-Path -LiteralPath $nodeExe)) {
  Write-Host 'Downloading an official Node.js 24 LTS portable runtime into this project...'
  New-Item -ItemType Directory -Force -Path $runtimeRoot | Out-Null
  $sums = (Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt').Content
  $match = [regex]::Match($sums, '(?m)^([a-f0-9]{64})\s+(node-v[0-9.]+-win-x64.zip)\s*$')
  if (-not $match.Success) { throw 'Could not identify the official Windows x64 package' }
  $archive = Join-Path $runtimeRoot $match.Groups[2].Value
  Invoke-WebRequest -UseBasicParsing ('https://nodejs.org/dist/latest-v24.x/' + $match.Groups[2].Value) -OutFile $archive
  if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLower() -ne $match.Groups[1].Value) { throw 'Node.js download checksum mismatch' }
  Expand-Archive -LiteralPath $archive -DestinationPath $runtimeRoot -Force
  $extracted = Join-Path $runtimeRoot ($match.Groups[2].Value -replace '.zip$', '')
  # Move only the freshly extracted, verified runtime inside the project.
  if (-not $extracted.StartsWith($runtimeRoot + '\')) { throw 'Unexpected extraction path' }
  Move-Item -LiteralPath $extracted -Destination $nodeRoot
}
$env:PATH = $nodeRoot + ';' + $env:PATH
& $nodeExe (Join-Path $nodeRoot 'node_modules\npm\bin\npm-cli.js') ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'JavaScript dependency installation failed' }
# Optional Python fallback: no board is needed for simulation.
$pythonVenv = Join-Path $projectRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $pythonVenv)) {
  $pythonCommand = Get-Command py,python -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($pythonCommand) {
    & $pythonCommand.Source -m venv (Join-Path $projectRoot '.venv')
  }
}
if (Test-Path -LiteralPath $pythonVenv) {
  & $pythonVenv -m ensurepip --upgrade
  & $pythonVenv -m pip install -r (Join-Path $projectRoot 'server\requirements.txt')
  if ($LASTEXITCODE -ne 0) { Write-Warning 'Python serial fallback unavailable; simulation still works.' }
}
& $nodeExe (Join-Path $nodeRoot 'node_modules\npm\bin\npm-cli.js') run build
if ($LASTEXITCODE -ne 0) { throw 'Dashboard build failed' }
& $nodeExe (Join-Path $nodeRoot 'node_modules\npm\bin\npm-cli.js') test
if ($LASTEXITCODE -ne 0) { throw 'Project tests failed' }
