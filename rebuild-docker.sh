#!/bin/bash
echo "=================================================="
echo "  AUCTION SYSTEM - DOCKER CLEANUP & REBUILD"
echo "=================================================="
echo ""

# Stop all running containers
echo "[1/6] Stopping all containers..."
docker-compose down

# Remove volumes
echo "[2/6] Removing Docker volumes..."
docker volume rm auction-system_postgres_data 2>/dev/null || true
docker volume rm auction-system_redis_data 2>/dev/null || true

# Remove old images
echo "[3/6] Removing old images..."
docker rmi auction-system-backend 2>/dev/null || true
docker rmi auction-system-frontend 2>/dev/null || true

# Prune system
echo "[4/6] Pruning Docker system..."
docker system prune -f

# Rebuild images
echo "[5/6] Rebuilding images..."
docker-compose build --no-cache

# Start containers
echo "[6/6] Starting containers..."
docker-compose up -d

echo ""
echo "=================================================="
echo "  CLEANUP & REBUILD COMPLETE!"
echo "=================================================="
echo ""
echo "Checking container status..."
sleep 5
docker-compose ps

echo ""
echo "To view logs: docker-compose logs -f"
