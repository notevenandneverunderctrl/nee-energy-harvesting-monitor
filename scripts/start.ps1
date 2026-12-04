$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$localNode = Join-Path $projectRoot '.runtime\node\node.exe'
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (Test-Path -LiteralPath $localNode) { $nodeExe = $localNode }
elseif ($nodeCommand) { $nodeExe = $nodeCommand.Source }
else { throw 'Node.js not installed. Run setup.bat once with internet access.' }
if (-not (Test-Path -LiteralPath (Join-Path $projectRoot 'website\dist\index.html'))) { throw 'Dashboard build missing. Run setup.bat.' }
try {
  $health = Invoke-RestMethod 'http://127.0.0.1:8787/api/health' -TimeoutSec 2
  if ($health.ok -and $health.protocol_version -eq 1) {
    if ($env:KINETIC_NO_BROWSER -ne '1') { Start-Process 'http://127.0.0.1:8787' }
    Write-Host 'The monitor is already running. Its dashboard has been opened.'
    exit 0
  }
} catch { }
Write-Host 'Starting Kinetic Energy Monitor. Keep this window open. Press Ctrl+C to stop.'
New-Item -ItemType Directory -Force -Path (Join-Path $projectRoot 'data') | Out-Null
$worker = Start-Process -FilePath $nodeExe -ArgumentList @('--import','tsx','server/src/index.ts') -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $projectRoot 'data\server.log') -RedirectStandardError (Join-Path $projectRoot 'data\server-error.log')
try {
  $ready = $false
  for ($attempt = 0; $attempt -lt 40; $attempt++) {
    if ($worker.HasExited) { throw 'Server exited. Read data\server-error.log.' }
    try { if ((Invoke-RestMethod 'http://127.0.0.1:8787/api/health' -TimeoutSec 1).ok) { $ready=$true; break } } catch { }
    Start-Sleep -Milliseconds 250
  }
  if (-not $ready) { throw 'Server did not become ready. Read data\server-error.log.' }
  if ($env:KINETIC_NO_BROWSER -ne '1') { Start-Process 'http://127.0.0.1:8787' }
  while (-not $worker.HasExited) { Start-Sleep -Milliseconds 500 }
} finally {
  if (-not $worker.HasExited) { Stop-Process -Id $worker.Id }
}
