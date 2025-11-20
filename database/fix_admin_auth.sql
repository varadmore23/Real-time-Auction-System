-- Fix admin authentication
-- This sets a proper BCrypt password hash for admin user
-- Password: Admin@6767
-- BCrypt hash generated with strength 10

UPDATE users 
SET password_hash = '$2a$10$rZjKqE3MqJxLKZ8nQCxlO.8ZnXxNxQG4KZLHhJp3xzJ5tYJyDwNfm',
    updated_at = CURRENT_TIMESTAMP
WHERE username = 'admin';

-- Verify update
SELECT username, email, 
       CASE WHEN firebase_uid IS NULL OR firebase_uid = '' THEN 'NO' ELSE 'YES' END as has_firebase,
       CASE WHEN password_hash IS NULL OR password_hash = '' THEN 'NO' ELSE 'YES' END as has_password
FROM users 
WHERE username = 'admin';
