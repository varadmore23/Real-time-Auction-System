# PowerShell script to clean Docker volumes and rebuild
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  AUCTION SYSTEM - DOCKER CLEANUP & REBUILD" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host ""

# Stop all running containers
Write-Host "[1/6] Stopping all containers..." -ForegroundColor Yellow
docker-compose down

# Remove volumes
Write-Host "[2/6] Removing Docker volumes..." -ForegroundColor Yellow
docker volume rm auction-system_postgres_data 2>$null
docker volume rm auction-system_redis_data 2>$null

# Remove old images
Write-Host "[3/6] Removing old images..." -ForegroundColor Yellow
docker rmi auction-system-backend 2>$null
docker rmi auction-system-frontend 2>$null

# Prune system
Write-Host "[4/6] Pruning Docker system..." -ForegroundColor Yellow
docker system prune -f

# Rebuild images
Write-Host "[5/6] Rebuilding images..." -ForegroundColor Yellow
docker-compose build --no-cache

# Start containers
Write-Host "[6/6] Starting containers..." -ForegroundColor Yellow
docker-compose up -d

Write-Host ""
Write-Host "==================================================" -ForegroundColor Green
Write-Host "  CLEANUP & REBUILD COMPLETE!" -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Checking container status..." -ForegroundColor Cyan
Start-Sleep -Seconds 5
docker-compose ps

Write-Host ""
Write-Host "To view logs: docker-compose logs -f" -ForegroundColor Cyan
