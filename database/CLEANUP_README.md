# Database Cleanup Script

This directory contains scripts to safely clean the auction database by removing all non-admin users and all auction-related data.

## ⚠️ WARNING

**This operation is IRREVERSIBLE!** Make sure to backup your database before running the cleanup script.

## What Gets Deleted

- ✅ All non-admin users (users where `username != 'admin'` AND `status != 'ADMIN'`)
- ✅ All auctions
- ✅ All bids
- ✅ All bid alerts
- ✅ All auction reports
- ✅ All failed bids
- ✅ All user messages related to auctions/reports
- ✅ All transaction logs
- ✅ All replication logs

## What Gets Preserved

- ✅ Admin users (identified by `username = 'admin'` OR `status = 'ADMIN'`)
- ✅ System tables: `server_state`, `server_health_metrics`
- ✅ Database schema and structure

## Prerequisites

1. Docker containers must be running
2. PostgreSQL container must be accessible
3. Database must be initialized

## Usage

### Option 1: PowerShell (Windows)

```powershell
cd database
.\run_cleanup.ps1
```

### Option 2: Bash (Linux/Mac)

```bash
cd database
chmod +x run_cleanup.sh
./run_cleanup.sh
```

### Option 3: Direct SQL Execution

```bash
docker exec -i auction-system-postgres-1 psql -U auctionuser -d auctiondb < database/cleanup_database.sql
```

## Script Details

### `cleanup_database.sql`

The main SQL script that performs the cleanup. It:

1. Identifies admin users to preserve
2. Deletes child tables first (respecting foreign key constraints)
3. Deletes parent tables
4. Removes non-admin users
5. Cleans up orphaned records
6. Provides detailed logging of each step

### Execution Order

The script deletes data in this order to maintain referential integrity:

1. `user_messages` (references auctions, users, reports)
2. `bid_alerts` (references auctions, users)
3. `auction_reports` (references auctions, users)
4. `failed_bids` (references auctions, users)
5. `bids` (references auctions, users)
6. `auctions` (references users)
7. `transaction_log` (system logs)
8. `replication_log` (system logs)
9. `users` (non-admin only)

## Verification

After running the cleanup, verify the results:

```sql
-- Check remaining users (should only be admin)
SELECT id, username, email, status FROM users;

-- Check remaining auctions (should be 0)
SELECT COUNT(*) FROM auctions;

-- Check remaining bids (should be 0)
SELECT COUNT(*) FROM bids;
```

## Troubleshooting

### Error: Container not found

**Solution**: Start Docker containers first:
```bash
docker-compose up -d
```

### Error: Permission denied

**Solution**: Make the script executable:
```bash
chmod +x run_cleanup.sh
```

### Error: Foreign key constraint violation

**Solution**: The script should handle this automatically. If you encounter this, check the order of deletions in the script.

### No admin users found

**Warning**: If no admin users are found, the script will warn you but continue. Make sure you have at least one admin user before running cleanup.

## Safety Features

- ✅ Transaction-based (all-or-nothing)
- ✅ Admin user identification before deletion
- ✅ Detailed logging at each step
- ✅ Verification summary at the end
- ✅ Warnings if admin users are missing

## Notes

- The script uses `LOWER(username) = 'admin'` to identify admin users (case-insensitive)
- The script also checks `status = 'ADMIN'` as an alternative admin identifier
- System tables (`server_state`, `server_health_metrics`) are never touched
- The script does NOT modify schemas, tables, or any code


