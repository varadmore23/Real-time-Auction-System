-- Migration: Add Firebase authentication support
-- This migration adds firebase_uid to the users table while maintaining all existing functionality

-- Add firebase_uid column to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS firebase_uid TEXT UNIQUE;

-- Make password_hash nullable since Firebase users won't have passwords stored locally
ALTER TABLE users 
ALTER COLUMN password_hash DROP NOT NULL;

-- Create index on firebase_uid for fast lookups
CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);

-- Note: Existing users without firebase_uid can still log in using the old password system
-- New users registered via Firebase will have firebase_uid set and password_hash as NULL
