# Runs cleanup_database.sql: deletes every account except the admin, and all auction data.
Set-Location (Join-Path $PSScriptRoot "..")

if (-not (docker compose ps -q postgres 2>$null)) {
    Write-Host "PostgreSQL is not running. Start it with: docker compose up -d" -ForegroundColor Red
    exit 1
}

Write-Host "This deletes all accounts except the admin, and all auctions, bids and messages." -ForegroundColor Yellow
if ((Read-Host "Continue? (y/N)") -notmatch '^[Yy]$') { exit 0 }

Get-Content database/cleanup_database.sql -Raw | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U auctionuser -d auctiondb
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host "Done." -ForegroundColor Green
