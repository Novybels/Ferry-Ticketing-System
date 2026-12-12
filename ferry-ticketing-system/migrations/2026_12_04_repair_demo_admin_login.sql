-- Repair the local demonstration administrator login.
-- Use only with the local/demo database. The demo password is admin123.
-- Change it before exposing this application to the public internet.

USE ferry_system;

-- Insert or repair the local demonstration admin row using a password hash.
INSERT INTO users (name, email, password_hash, role)
INSERT INTO users (name, email, password_hash, role)
VALUES (
    'Port Administrator',
    'admin@sailvisayas.ph',
    '$2y$12$nqYVhSL3k1BMoN/hvPFLMOMwbsEkepR/YVQQMLLqOzbqmQV7nqopS',
    'admin'
)
ON DUPLICATE KEY UPDATE
    name = 'Port Administrator',
    password_hash = '$2y$12$nqYVhSL3k1BMoN/hvPFLMOMwbsEkepR/YVQQMLLqOzbqmQV7nqopS',
    role = 'admin';

-- Verify the administrator account exists and has the admin role.
SELECT id, name, email, role
FROM users
WHERE email = 'admin@sailvisayas.ph';
