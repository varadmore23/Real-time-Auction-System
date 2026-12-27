# Real-Time Auction System

A live auction house. Bidders raise numbered paddles, everyone sees every bid the moment it lands, and three
cooperating servers keep the result consistent. It began as DOAS, a distributed systems course project, and
demonstrates Java RMI, multithreading, Lamport clocks, leader election, two-phase commit and load balancing.

**[Try the live demo](https://real-time-auction-amber.vercel.app)**. It uses simulated bidders and play money.

![The catalogue, with the next lot to close on the block](docs/screenshots/auction-list.png)

| Bidding on a lot | Running the room |
|---|---|
| ![A lot page](docs/screenshots/bidding.png) | ![The admin overview](docs/screenshots/admin.png) |

## Try it without a backend

Demo mode runs the whole interface against an auction house inside the browser: simulated bidders, play money,
and a switch between collector, seller and admin. Nothing leaves the tab.

```bash
cd frontend
npm install
REACT_APP_DEMO_MODE=true npm start
```

## Run the real thing

You need Docker with Compose, and a Google/Firebase or email account to sign in with.

```bash
cp .env.example .env      # set ADMIN_EMAIL to your own address
docker compose up -d --build
```

Open http://localhost, register with the `ADMIN_EMAIL` address and confirm it. That account becomes the admin.
**Without an admin, listings cannot be approved and sales cannot be paid out.**

`./manage.sh help` lists shortcuts for starting, stopping, logs and health checks.

| Setting (`.env`) | Meaning |
|---|---|
| `ADMIN_EMAIL` | The verified address that becomes the admin |
| `DB_PASSWORD` | Database password; set it before the first start |
| `HTTP_PORT` | Port of the site, 80 by default |
| `BING_API_KEY`, `TINEYE_API_KEY` | Optional reverse image search for new listings |

### Upgrading a database from an earlier version

```bash
docker compose up -d postgres
docker compose exec -T postgres psql -U auctionuser -d auctiondb < database/migration_schema_sync.sql
docker compose up -d --build
```

The migration can be run more than once. Older accounts that only had a password stored in this database must
register again with Firebase.

## How it works

```
             browser
                │  HTTP and WebSocket
              nginx                    serves the site, balances by least connections
      ┌─────────┼─────────┐
   server 1 ── server 2 ── server 3    Spring Boot; RMI between them
      └─────────┼─────────┘
        PostgreSQL · Redis
```

| Topic | Where | What it does |
|---|---|---|
| Java RMI | `DistributedCoordinatorService` | Heartbeats, elections, clock updates and replication notices between servers |
| Multithreading | same, `AuctionService` | Heartbeat, election and closing work run on scheduled and pooled threads |
| Lamport clocks | `LamportClockService` | Every bid carries a logical timestamp, shown on the admin's Servers tab |
| Leader election | `DistributedCoordinatorService` | Bully election when the coordinator disappears or an admin asks; a ring election is implemented too |
| Two-phase commit | `TwoPhaseCommitService` | Prepare, commit and abort over RMI. Bids and payments themselves rely on database transactions |
| Consistency | `AuctionService` | A Redis lock, plus a row lock in PostgreSQL, let one bid through at a time. Bidding stays safe when Redis is down |
| Live updates | `RealtimeBroadcaster` | A bid taken by one server reaches browsers connected to any server, through Redis |
| Load balancing | `nginx/nginx.conf` | Least connections; a server that stops answering is skipped |

### Rules of the house

- Browsing is open to everyone. Bidding and selling need a signed-in account with a confirmed email.
- One bid can raise the price by up to ₹1,000, and your wallet must cover it together with the other bids you lead.
- Listing costs ₹25, or ₹100 from a starting price of ₹5,000. It is charged when the listing is approved.
- When a lot closes, the winner pays, the seller receives 97.5% and the house keeps 2.5%.
- Wallet money is not real: there is no payment provider behind "Add funds".

## API

Protected calls need a Firebase ID token in `Authorization: Bearer …`. A full list is served at
`/api/docs/endpoints`.

| Call | Who | |
|---|---|---|
| `GET /api/auctions`, `/active`, `/{id}`, `/{id}/bids` | anyone | Lots and their bids |
| `POST /api/auctions` | signed in | List a lot |
| `POST /api/auctions/{id}/bids` | signed in | Bid: `{"amount": 1500}` |
| `POST /api/auctions/{id}/report` | signed in | Report a lot |
| `POST /api/users/firebase/register`, `/login` | anyone | Create or open an account from an ID token |
| `PUT /api/users/{id}` | yourself | Change your username |
| `GET /api/wallet/balance/{id}`, `/transactions/{id}` | yourself | Wallet |
| `POST /api/wallet/add-funds/{id}` | yourself | Add funds |
| `POST /api/files/upload` | signed in | Upload a picture |
| `/api/admin/**` | admin | Listings, accounts, reports, money, servers |
| `GET /api/health` | anyone | Is this server up? |

WebSocket (STOMP) at `/ws`: subscribe to `/topic/auctions` or `/topic/auction/{id}` for bids, and to
`/user/queue/notifications` for your own.

## Development

```bash
docker compose up -d postgres                             # published on localhost:5433
cd backend
DB_PORT=5433 ADMIN_EMAIL=you@example.com FILE_UPLOAD_DIR=./uploads mvn spring-boot:run   # localhost:8081
cd ../frontend && npm install && npm start                # localhost:3000, uses the backend on 8081
```

See [SETUP_GUIDE.md](SETUP_GUIDE.md) for running outside Docker, and [TESTING_GUIDE.md](TESTING_GUIDE.md) for tests.

```
backend/src/main/java/com/auction/system/
  auth/        who is calling, and what they may do
  controller/  REST endpoints
  realtime/    live events across servers
  rmi/         the interface servers use among themselves
  service/     the rules
frontend/src/
  demo/        the in-browser auction house
  services/    API, sign-in, live updates
  context/     account, auctions, theme
  pages/  components/  styles/
database/      schema and migrations
nginx/         load balancer
```

## Deploying

**The site** is static. `frontend/vercel.json` holds the Vercel settings; use `frontend` as the root directory.

| Build variable | |
|---|---|
| `REACT_APP_DEMO_MODE=true` | Publish the demo; no backend needed |
| `REACT_APP_API_URL=https://api.example.com` | Use a backend on another host. Leave demo mode unset |

**The backend** needs machines that keep running (RMI, WebSockets, PostgreSQL, Redis), so it does not fit
serverless hosting. Any server with Docker can run `docker-compose.yml`; put HTTPS in front of it.

Add the site's domain under Firebase Authentication → Settings → Authorized domains, or Google sign-in is refused.

## More

[Quick start](QUICK_START.md) · [Setup](SETUP_GUIDE.md) · [Testing](TESTING_GUIDE.md) ·
[Wallet](WALLET_SYSTEM.md) · [Troubleshooting](TROUBLESHOOTING.md) · [Contributing](CONTRIBUTING.md)

## Author and license

Created by **Omkar Bhoir** ([@whoknows1409](https://github.com/whoknows1409)) for a distributed systems course.
[MIT License](LICENSE).
