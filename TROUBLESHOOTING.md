# Troubleshooting

Start with `docker compose ps` and `docker compose logs -f auction-server-1`.

## Signing in

| What you see | Why, and what to do |
|---|---|
| "Confirm your email first" | Open the link in the message Firebase sent. The sign-in page can send it again. |
| Google sign-in is refused on your own domain | Add the domain under Firebase Authentication → Settings → Authorized domains. |
| An account from an earlier version can't sign in | Passwords are no longer kept in this database. Register again with the same address. |
| You are not the admin | `ADMIN_EMAIL` must be exactly the address you confirmed. Change `.env`, run `docker compose up -d`, and sign in again. |

## Selling and bidding

| What you see | Why, and what to do |
|---|---|
| A listing stays under review | Its picture did not pass the automatic check, the seller can't cover the listing fee, or there is no admin yet. Look under **Listings to review**. |
| "You have ₹… available" | Your balance must cover this bid and every other lot you lead. Add funds. |
| "Bid cannot be more than ₹1000 above the current price" | That is the limit for one bid. Bid again for more. |
| "Bidding is paused" | An admin flagged the lot and its seller is not verified. |
| "Live updates paused" | The WebSocket is down and reconnects by itself. If it never does, the proxy in front must allow upgrades on `/ws`. |

## Servers

**The site shows "502" or "The auction server is not responding".** The backend takes up to half a minute to start. After
that, look in the logs for a database error.

**A column or table is missing.** The database was created by an earlier version. Run the
[migration](README.md#upgrading-a-database-from-an-earlier-version).

**The database refuses the password.** `DB_PASSWORD` only takes effect when the database is first created. Set it back,
or start over with `docker compose down -v`, which deletes all data.

**Port 80 is taken.** Set `HTTP_PORT` in `.env`.

**The servers don't see each other.** The Servers tab of the admin page shows which ones answer. Look for `RMI` in their logs,
and check `PEER_SERVERS`.

**Uploaded pictures are missing.** nginx serves them from the `uploads_data` volume that the servers write to:
`docker compose exec nginx ls /app/uploads`.

## Back up and start over

```bash
docker compose exec -T postgres pg_dump -U auctionuser auctiondb > backup.sql
```

```bash
docker compose down -v
docker compose up -d --build
```

The second block deletes everything, uploads included.
