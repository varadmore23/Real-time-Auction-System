#!/bin/bash
# Runs cleanup_database.sql: deletes every account except the admin, and all auction data.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ -z "$(docker compose ps -q postgres 2>/dev/null)" ]; then
    echo "PostgreSQL is not running. Start it with: docker compose up -d" >&2
    exit 1
fi

echo "This deletes all accounts except the admin, and all auctions, bids and messages."
read -r -p "Continue? (y/N): " confirm
[[ $confirm =~ ^[Yy]$ ]] || exit 0

docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U auctionuser -d auctiondb < database/cleanup_database.sql
echo "Done."
