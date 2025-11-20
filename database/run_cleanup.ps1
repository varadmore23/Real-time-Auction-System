# PowerShell script to run database cleanup
# This script executes the cleanup_database.sql file

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Database Cleanup Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Docker container is running
$containerName = "auction-system-postgres-1"
$containerStatus = docker ps --filter "name=$containerName" --format "{{.Status}}"

if (-not $containerStatus) {
    Write-Host "ERROR: PostgreSQL container '$containerName' is not running!" -ForegroundColor Red
    Write-Host "Please start the containers with: docker-compose up -d" -ForegroundColor Yellow
    exit 1
}

Write-Host "PostgreSQL container is running: $containerStatus" -ForegroundColor Green
Write-Host ""

# Get the script directory
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sqlFile = Join-Path $scriptDir "cleanup_database.sql"

if (-not (Test-Path $sqlFile)) {
    Write-Host "ERROR: SQL file not found: $sqlFile" -ForegroundColor Red
    exit 1
}

Write-Host "Executing cleanup script: $sqlFile" -ForegroundColor Yellow
Write-Host ""
Write-Host "WARNING: This will delete all non-admin users and all auction data!" -ForegroundColor Red
Write-Host "Press Ctrl+C to cancel, or wait 5 seconds to continue..." -ForegroundColor Yellow
Write-Host ""

Start-Sleep -Seconds 5

# Execute the SQL script
Write-Host "Running cleanup..." -ForegroundColor Cyan
Write-Host ""

docker exec -i $containerName psql -U auctionuser -d auctiondb < $sqlFile

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "Cleanup completed successfully!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "Cleanup failed! Check the error above." -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    exit 1
}


