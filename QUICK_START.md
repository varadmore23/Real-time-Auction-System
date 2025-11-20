# 🚀 Quick Start Guide - Running the Auction System

## Step 1: Start Docker Desktop
**IMPORTANT**: Make sure Docker Desktop is running!
- Look for Docker icon in Windows system tray
- If not running, start Docker Desktop from Start Menu
- Wait until Docker Desktop shows "Running" status

## Step 2: Build and Start the System
Once Docker Desktop is running, execute these commands:

```powershell
# Build all Docker images (this will take a few minutes the first time)
docker-compose build

# Start all services
docker-compose up -d

# Check status
docker-compose ps
```

## Step 3: Wait for Services to Start
The services need about 30-60 seconds to fully start. Check logs:

```powershell
# View all logs
docker-compose logs -f

# Or check specific service
docker-compose logs -f auction-server-1
```

## Step 4: Access the Application
- **Frontend**: http://localhost
- **API Health**: http://localhost/api/auctions/status
- **Admin Dashboard**: http://localhost/admin

## Troubleshooting

### If ports are already in use:
- Check what's using port 80: `netstat -ano | findstr :80`
- You can change ports in `docker-compose.yml`

### If services fail to start:
```powershell
# Check logs
docker-compose logs

# Restart services
docker-compose restart

# Rebuild if needed
docker-compose up -d --build
```

### Stop the system:
```powershell
docker-compose down
```

### Clean everything (including data):
```powershell
docker-compose down -v
```

