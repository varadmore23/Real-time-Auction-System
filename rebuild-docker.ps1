# Starts over: deletes all data, rebuilds the images without the cache, and starts the system.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "This deletes the database and all uploaded files." -ForegroundColor Yellow
if ((Read-Host "Continue? (y/N)") -notmatch '^[Yy]$') { exit 0 }

docker compose down -v
docker compose build --no-cache
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose up -d
docker compose ps
Write-Host "Logs: docker compose logs -f"
