-- ============================================================================
-- Database Cleanup Script
-- Purpose: Remove all non-admin users and all auction-related data
-- 
-- IMPORTANT: This script preserves admin users and system tables
-- ============================================================================

-- Start transaction for safety
BEGIN;

-- Log start
DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Starting database cleanup...';
    RAISE NOTICE '========================================';
END $$;

-- ============================================================================
-- STEP 1: Identify and log admin users (to be preserved)
-- ============================================================================
DO $$
DECLARE
    admin_count INTEGER;
    admin_ids UUID[];
BEGIN
    -- Find admin users by username='admin' OR status='ADMIN'
    SELECT COUNT(*), ARRAY_AGG(id)
    INTO admin_count, admin_ids
    FROM users
    WHERE LOWER(username) = 'admin' OR status = 'ADMIN';
    
    RAISE NOTICE 'Step 1: Found % admin user(s) to preserve', admin_count;
    
    IF admin_count = 0 THEN
        RAISE WARNING 'No admin users found! Proceeding with caution...';
    ELSE
        RAISE NOTICE 'Admin user IDs: %', array_to_string(admin_ids, ', ');
    END IF;
END $$;

-- ============================================================================
-- STEP 2: Delete auction-related child tables (respecting foreign keys)
-- ============================================================================

-- 2.1: Delete user messages (references auctions, users, reports)
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM user_messages
    WHERE auction_id IS NOT NULL 
       OR report_id IS NOT NULL
       OR user_id NOT IN (
           SELECT id FROM users 
           WHERE LOWER(username) = 'admin' OR status = 'ADMIN'
       );
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 2.1: Deleted % user message(s)', deleted_count;
END $$;

-- 2.2: Delete bid alerts (references auctions, users)
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM bid_alerts;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 2.2: Deleted % bid alert(s)', deleted_count;
END $$;

-- 2.3: Delete auction reports (references auctions, users)
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM auction_reports;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 2.3: Deleted % auction report(s)', deleted_count;
END $$;

-- 2.4: Delete failed bids (references auctions, users)
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM failed_bids;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 2.4: Deleted % failed bid(s)', deleted_count;
END $$;

-- 2.5: Delete bids (references auctions, users)
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM bids;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 2.5: Deleted % bid(s)', deleted_count;
END $$;

-- ============================================================================
-- STEP 3: Delete auctions (parent table, references users)
-- ============================================================================
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM auctions;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 3: Deleted % auction(s)', deleted_count;
END $$;

-- ============================================================================
-- STEP 4: Clear transaction and replication logs (auction-related data)
-- ============================================================================

-- 4.1: Clear transaction log (may contain auction operations)
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM transaction_log;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 4.1: Deleted % transaction log entry/entries', deleted_count;
END $$;

-- 4.2: Clear replication log (may contain auction operations)
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM replication_log;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 4.2: Deleted % replication log entry/entries', deleted_count;
END $$;

-- ============================================================================
-- STEP 5: Delete non-admin users (preserve admin users)
-- ============================================================================
DO $$
DECLARE
    deleted_count INTEGER;
    preserved_count INTEGER;
BEGIN
    -- Count users to preserve
    SELECT COUNT(*) INTO preserved_count
    FROM users
    WHERE LOWER(username) = 'admin' OR status = 'ADMIN';
    
    -- Delete all users except admin
    DELETE FROM users
    WHERE LOWER(username) != 'admin' AND status != 'ADMIN';
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RAISE NOTICE 'Step 5: Deleted % non-admin user(s)', deleted_count;
    RAISE NOTICE 'Step 5: Preserved % admin user(s)', preserved_count;
END $$;

-- ============================================================================
-- STEP 6: Clean up orphaned user messages (if any remain)
-- ============================================================================
DO $$
DECLARE
    deleted_count INTEGER;
BEGIN
    -- Delete any remaining user messages for deleted users
    DELETE FROM user_messages
    WHERE user_id NOT IN (SELECT id FROM users);
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    IF deleted_count > 0 THEN
        RAISE NOTICE 'Step 6: Deleted % orphaned user message(s)', deleted_count;
    END IF;
END $$;

-- ============================================================================
-- STEP 7: Verification and Summary
-- ============================================================================
DO $$
DECLARE
    user_count INTEGER;
    auction_count INTEGER;
    bid_count INTEGER;
    admin_count INTEGER;
BEGIN
    -- Count remaining records
    SELECT COUNT(*) INTO user_count FROM users;
    SELECT COUNT(*) INTO auction_count FROM auctions;
    SELECT COUNT(*) INTO bid_count FROM bids;
    SELECT COUNT(*) INTO admin_count 
    FROM users 
    WHERE LOWER(username) = 'admin' OR status = 'ADMIN';
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Cleanup Summary:';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Remaining users: % (admin: %)', user_count, admin_count;
    RAISE NOTICE 'Remaining auctions: %', auction_count;
    RAISE NOTICE 'Remaining bids: %', bid_count;
    RAISE NOTICE '========================================';
    
    IF admin_count = 0 THEN
        RAISE WARNING 'WARNING: No admin users found after cleanup!';
    END IF;
    
    IF auction_count > 0 OR bid_count > 0 THEN
        RAISE WARNING 'WARNING: Some auction data may still exist!';
    END IF;
END $$;

-- Commit transaction
COMMIT;

-- Final log
DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Database cleanup completed successfully!';
    RAISE NOTICE '========================================';
END $$;


