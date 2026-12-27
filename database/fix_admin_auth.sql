-- Clears the admin's old password hash and shows how the account signs in.
-- Passwords are checked by Firebase only: sign in with the address in ADMIN_EMAIL.

UPDATE users
SET password_hash = NULL,
    updated_at = CURRENT_TIMESTAMP
WHERE username = 'admin';

SELECT username, email,
       CASE WHEN firebase_uid IS NULL OR firebase_uid = '' THEN 'NO' ELSE 'YES' END AS has_firebase
FROM users
WHERE username = 'admin';
