#!/bin/bash
# Starts over: deletes all data, rebuilds the images without the cache, and starts the system.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

echo "This deletes the database and all uploaded files."
read -r -p "Continue? (y/N): " confirm
[[ $confirm =~ ^[Yy]$ ]] || exit 0

docker compose down -v
docker compose build --no-cache
docker compose up -d
docker compose ps
echo "Logs: docker compose logs -f"
