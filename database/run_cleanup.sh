#!/bin/bash
# Bash script to run database cleanup
# This script executes the cleanup_database.sql file

echo "========================================"
echo "Database Cleanup Script"
echo "========================================"
echo ""

# Check if Docker container is running
CONTAINER_NAME="auction-system-postgres-1"
if ! docker ps --format "{{.Names}}" | grep -q "^${CONTAINER_NAME}$"; then
    echo "ERROR: PostgreSQL container '$CONTAINER_NAME' is not running!"
    echo "Please start the containers with: docker-compose up -d"
    exit 1
fi

echo "PostgreSQL container is running"
echo ""

# Get the script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SQL_FILE="${SCRIPT_DIR}/cleanup_database.sql"

if [ ! -f "$SQL_FILE" ]; then
    echo "ERROR: SQL file not found: $SQL_FILE"
    exit 1
fi

echo "Executing cleanup script: $SQL_FILE"
echo ""
echo "WARNING: This will delete all non-admin users and all auction data!"
echo "Press Ctrl+C to cancel, or wait 5 seconds to continue..."
echo ""

sleep 5

# Execute the SQL script
echo "Running cleanup..."
echo ""

docker exec -i "$CONTAINER_NAME" psql -U auctionuser -d auctiondb < "$SQL_FILE"

if [ $? -eq 0 ]; then
    echo ""
    echo "========================================"
    echo "Cleanup completed successfully!"
    echo "========================================"
else
    echo ""
    echo "========================================"
    echo "Cleanup failed! Check the error above."
    echo "========================================"
    exit 1
fi


