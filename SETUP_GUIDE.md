# 🚀 Setup Guide: Distributed Online Auction System

## Prerequisites Check

### ✅ Installed
- ✅ Java 24.0.2 (compatible with Java 17+ requirement)
- ✅ Node.js v22.11.0
- ✅ npm v10.9.0
- ✅ Backend JAR already built (`backend/target/distributed-auction-system-1.0.0.jar`)
- ✅ Frontend dependencies installed (`frontend/node_modules/`)

### ❌ Missing
- ❌ Maven (required for rebuilding backend)
- ❌ Docker Desktop (required for full system deployment)
- ❌ PostgreSQL (local installation, or use Docker)
- ❌ Redis (local installation, or use Docker)

---

## Installation Options

### Option 1: Install Docker Desktop (Recommended)

**Why Docker?**
- Runs entire system (PostgreSQL, Redis, Nginx, 3 backend servers) in containers
- No need to install individual services
- Matches production environment
- Easy to start/stop/reset

**Steps:**
1. Download Docker Desktop for Windows: https://www.docker.com/products/docker-desktop
2. Install and restart your computer
3. Start Docker Desktop
4. Run: `docker-compose up -d`

**Advantages:**
- ✅ Full system with one command
- ✅ Isolated environment
- ✅ Easy cleanup
- ✅ Production-like setup

---

### Option 2: Install Maven for Local Development

**Why Maven?**
- Required to rebuild backend from source
- Useful for development and testing

**Installation Methods:**

#### Method A: Using Chocolatey (if installed)
```powershell
choco install maven
```

#### Method B: Manual Installation
1. Download Maven: https://maven.apache.org/download.cgi
2. Extract to `C:\Program Files\Apache\maven`
3. Add to PATH:
   - System Properties → Environment Variables
   - Add `C:\Program Files\Apache\maven\bin` to PATH
4. Verify: `mvn -version`

**Verify Installation:**
```powershell
mvn -version
```

---

### Option 3: Install PostgreSQL & Redis Locally

**PostgreSQL:**
1. Download: https://www.postgresql.org/download/windows/
2. Install with default settings
3. Create database: `auctiondb`
4. Run `database/init.sql` to initialize schema

**Redis:**
1. Download Windows port: https://github.com/microsoftarchive/redis/releases
2. Or use WSL2: `wsl --install` then `sudo apt install redis`

**Configuration:**
- Update `backend/src/main/resources/application.yml`:
  - `DB_HOST: localhost`
  - `DB_PORT: 5432`
  - `REDIS_HOST: localhost`
  - `REDIS_PORT: 6379`

---

## Running the Project

### Using Docker (Recommended)

```powershell
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Check status
docker-compose ps
```

**Access URLs:**
- Frontend: http://localhost
- API: http://localhost/api/auctions
- Health: http://localhost/api/health

---

### Local Development (Without Docker)

#### Backend Only

```powershell
# Using existing JAR (if compatible)
cd backend
java -jar target/distributed-auction-system-1.0.0.jar

# Or rebuild with Maven
mvn clean install
mvn spring-boot:run

# With specific server ID and port
java -jar target/distributed-auction-system-1.0.0.jar --server.port=8081 --app.server.id=1
```

**Note:** Backend requires PostgreSQL and Redis running locally.

#### Frontend Only

```powershell
cd frontend
npm start
```

Access: http://localhost:3000

**Note:** Frontend will proxy API requests to `http://localhost:8081` (configured in `package.json`).

---

### Multi-Server Setup (Advanced)

To run multiple backend servers locally:

**Terminal 1:**
```powershell
java -jar backend/target/distributed-auction-system-1.0.0.jar --server.port=8081 --app.server.id=1 --app.server.rmi.port=1101 --app.server.peers="localhost:1102,localhost:1103"
```

**Terminal 2:**
```powershell
java -jar backend/target/distributed-auction-system-1.0.0.jar --server.port=8082 --app.server.id=2 --app.server.rmi.port=1102 --app.server.peers="localhost:1101,localhost:1103"
```

**Terminal 3:**
```powershell
java -jar backend/target/distributed-auction-system-1.0.0.jar --server.port=8083 --app.server.id=3 --app.server.rmi.port=1103 --app.server.peers="localhost:1101,localhost:1102"
```

---

## Building the Project

### Backend

```powershell
cd backend
mvn clean install
```

**Output:** `backend/target/distributed-auction-system-1.0.0.jar`

### Frontend

```powershell
cd frontend
npm install
npm run build
```

**Output:** `frontend/build/` directory

---

## Verification

### Check Backend

```powershell
# Health check
curl http://localhost:8081/api/health

# List auctions
curl http://localhost:8081/api/auctions
```

### Check Frontend

```powershell
# If running locally
curl http://localhost:3000

# If using Docker
curl http://localhost
```

### Check Database

```powershell
# If using Docker
docker exec -it auction-system-postgres-1 psql -U auctionuser -d auctiondb -c "\dt"

# If using local PostgreSQL
psql -U auctionuser -d auctiondb -c "\dt"
```

---

## Troubleshooting

### Port Already in Use

**Error:** `Port 8081 is already in use`

**Solution:**
```powershell
# Find process using port
netstat -ano | findstr :8081

# Kill process (replace PID)
taskkill /PID <PID> /F

# Or change port in application.yml
```

### Database Connection Failed

**Error:** `Unable to connect to database`

**Solutions:**
1. Check PostgreSQL is running: `pg_isready`
2. Verify credentials in `application.yml`
3. Check database exists: `psql -U auctionuser -d auctiondb`
4. Run initialization script: `database/init.sql`

### Redis Connection Failed

**Error:** `Unable to connect to Redis`

**Solutions:**
1. Check Redis is running: `redis-cli ping` (should return PONG)
2. Verify host/port in `application.yml`
3. Check firewall settings

### RMI Connection Issues

**Error:** `Connection refused`

**Solutions:**
1. Verify RMI ports are not blocked by firewall
2. Check `app.server.peers` configuration
3. Ensure servers are started in correct order

### Frontend Build Issues

**Error:** `npm install` fails

**Solutions:**
```powershell
# Clear cache
npm cache clean --force

# Delete node_modules and reinstall
rm -r node_modules
npm install --legacy-peer-deps

# Or use yarn
yarn install
```

---

## Next Steps

1. **Install Docker Desktop** (easiest option)
2. **Run**: `docker-compose up -d`
3. **Access**: http://localhost
4. **Test**: Create an auction and place bids
5. **Monitor**: Check admin dashboard at http://localhost/admin

---

## Development Workflow

### Making Changes

**Backend:**
1. Edit Java files in `backend/src/main/java/`
2. Rebuild: `mvn clean install`
3. Restart: `mvn spring-boot:run`

**Frontend:**
1. Edit files in `frontend/src/`
2. Auto-reloads in dev mode (`npm start`)
3. Rebuild for production: `npm run build`

### Testing Distributed Features

1. **Leader Election**: Stop coordinator server, watch election logs
2. **Load Balancing**: Send multiple requests, check distribution
3. **Clock Sync**: Monitor Lamport clock values in admin dashboard
4. **Replication**: Create auction, verify on all servers

---

## Additional Resources

- **README.md**: Comprehensive project documentation
- **TROUBLESHOOTING.md**: Common issues and solutions
- **PROJECT_ANALYSIS.md**: Detailed project analysis
- **API Documentation**: http://localhost/api (when running)

---

**Last Updated**: $(Get-Date)
**System**: Windows 10/11
**Project**: DOAS - Distributed Online Auction System




