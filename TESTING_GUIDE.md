# Testing

## Automated

```bash
cd backend
mvn test
```

The tests boot the real application against a real PostgreSQL, which is downloaded and started for you, set up by
`database/init.sql`. Only Firebase is replaced (`FakeTokenVerifier`).

| Class | Covers |
|---|---|
| `BiddingTest` | Bid rules, simultaneous bids, closing, payment, listing fees |
| `AccountsTest` | Registration, who may do what, the admin account |
| `LiveUpdatesTest` | Bids arriving over the WebSocket |

`npm run build` in `frontend` with `CI=true` fails on any lint warning.

## Clicking through without Firebase

`mvn spring-boot:test-run` in `backend` starts the server with the fake sign-in. Send
`Authorization: Bearer test:alice` and you are alice@example.com. Register first:

```bash
curl -X POST localhost:8081/api/users/firebase/register -H 'Content-Type: application/json' \
  -d '{"idToken":"test:alice","username":"alice"}'
curl localhost:8081/api/auctions -H 'Authorization: Bearer test:alice'
```

Never expose a server started this way: anyone can be anyone.

## By hand

1. Sell a lot, approve it as the admin, and open it in two browsers with different accounts.
2. Bid in one. The other shows the new price and raises the paddle at once.
3. Bid in the second. The first is told it was outbid, on whichever page it is.
4. End the auction as the admin. The winner sees the announcement, and all three wallets change.
5. On the Servers tab, note the coordinator, stop it (for server 3: `docker compose stop auction-server-3`), and bid again.
