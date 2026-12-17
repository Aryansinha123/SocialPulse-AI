param(
 [ValidateRange(1024,65535)][int]$Port = 3000,
 [switch]$SkipBuild,
 [switch]$BuildOnly
)
$ErrorActionPreference = 'Stop'
$root=$PSScriptRoot
$python=Join-Path $root '.venv\Scripts\python.exe'
$env:NEXT_TELEMETRY_DISABLED='1'
if(-not $BuildOnly -and -not (Test-Path -LiteralPath $python -PathType Leaf)){throw 'Set up .venv from requirements-api.lock.txt first.'}
Push-Location (Join-Path $root 'web')
try {
 if(-not $SkipBuild){ & npm.cmd run build; if($LASTEXITCODE){throw "Next build failed ($LASTEXITCODE)."} }
 if(-not $BuildOnly){ & npm.cmd run start -- --hostname 127.0.0.1 --port $Port; if($LASTEXITCODE){throw "Next exited ($LASTEXITCODE)."} }
} finally {Pop-Location}
