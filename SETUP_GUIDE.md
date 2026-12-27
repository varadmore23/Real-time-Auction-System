# Setup without Docker

For day-to-day development it is handier to run the parts yourself. You need Java 17 or newer, Maven, Node 20 and
PostgreSQL 15. Redis is optional: with a single server everything works without it.

## Database

Either take only PostgreSQL from Compose (`docker compose up -d postgres`, which publishes it on port 5433), or create
one yourself:

```bash
createuser auctionuser --pwprompt          # the backend expects "auctionpass" unless you set DB_PASSWORD
createdb auctiondb --owner auctionuser
psql -U auctionuser -h localhost -d auctiondb -f database/init.sql
```

## Backend

```bash
cd backend
DB_PORT=5432 ADMIN_EMAIL=you@example.com FILE_UPLOAD_DIR=./uploads mvn spring-boot:run
```

| Variable | Default |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | `localhost`, `5432`, `auctiondb`, `auctionuser`, `auctionpass` |
| `REDIS_HOST`, `REDIS_PORT` | `localhost`, `6379` |
| `SERVER_ID`, `SERVER_PORT`, `RMI_PORT` | `1`, `8081`, `1101` |
| `PEER_SERVERS` | `localhost:1102`; the RMI addresses of the other servers |
| `ADMIN_EMAIL` | none |
| `FILE_UPLOAD_DIR` | `/app/uploads` |

### Several servers

Give each its own ports and list the others as peers. They need the same database, Redis and upload folder.

```bash
SERVER_ID=1 SERVER_PORT=8081 RMI_PORT=1101 PEER_SERVERS=localhost:1102 mvn spring-boot:run
SERVER_ID=2 SERVER_PORT=8082 RMI_PORT=1102 PEER_SERVERS=localhost:1101 mvn spring-boot:run
```

The Servers tab of the admin page shows who coordinates. Stop that one and watch another take over.

## Frontend

```bash
cd frontend
npm install
npm start
```

It opens on http://localhost:3000 and uses the backend on port 8081. For a backend elsewhere, set
`REACT_APP_API_URL`. For none at all, set `REACT_APP_DEMO_MODE=true`.

### Your own Firebase project

Sign-in uses the Firebase project `auction-zerfect`. To use another, turn on the Email/Password and Google providers
in it, then change the values in `frontend/src/services/firebaseAuth.js` and the project id in
`backend/src/main/java/com/auction/system/config/FirebaseConfig.java`.
