-- Cleanup all dummy data and update admin user
-- Usage: psql -v admin_email=you@example.com -f cleanup_and_update_admin.sql
-- Use the same address as ADMIN_EMAIL.
-- This script removes all seeded data except the updated admin user

-- Start transaction
BEGIN;

-- Delete all bids first (foreign key constraint)
DELETE FROM bids;

-- Delete all auctions
DELETE FROM auctions;

-- Delete all users except admin
DELETE FROM users WHERE username != 'admin';

-- Update admin user with new credentials
-- Firebase keeps the password; the account is linked on the next sign-in
UPDATE users 
SET 
    email = :'admin_email',
    firebase_uid = NULL,  -- Will be set when admin first logs in with Firebase
    password_hash = NULL,  -- Password managed by Firebase
    updated_at = NOW()
WHERE username = 'admin';

-- Verify cleanup
SELECT 'Users after cleanup:' as info, COUNT(*) as count FROM users;
SELECT 'Auctions after cleanup:' as info, COUNT(*) as count FROM auctions;
SELECT 'Bids after cleanup:' as info, COUNT(*) as count FROM bids;

-- Show admin user
SELECT id, username, email, firebase_uid, created_at FROM users WHERE username = 'admin';

COMMIT;
