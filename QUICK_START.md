# Quick start

1. Start Docker, then copy the settings and put your own address in `ADMIN_EMAIL`:

   ```bash
   cp .env.example .env
   ```

2. Build and start. The first build takes a few minutes.

   ```bash
   docker compose up -d --build
   ```

3. Open http://localhost. Register with the `ADMIN_EMAIL` address, confirm the email, and sign in: you are the admin.

4. Register a second account to sell and a third to bid, and give each some money under **Wallet**. Admins can't bid or
   sell. Put up a lot with **Sell something**. If the picture check doesn't approve it by itself, approve it as the admin under
   **Listings to review**.

| | |
|---|---|
| Is it running? | `docker compose ps` or http://localhost/api/health |
| Logs | `docker compose logs -f auction-server-1` |
| Another port | set `HTTP_PORT` in `.env` |
| Stop | `docker compose down` |
| Stop and delete all data | `docker compose down -v` |

No Docker at hand? [Demo mode](README.md#try-it-without-a-backend) needs only Node.
