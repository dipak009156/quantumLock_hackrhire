-- V7__fix_seed_passwords.sql
-- Replaces the placeholder bcrypt hash from V2/V6 with a verified bcrypt hash of "password123"
-- ONLY for untouched seed accounts that still hold the placeholder hash.
-- Custom user-set passwords are never touched.

UPDATE app_user
SET password_hash = '$2a$10$iyTY865wOEJQZYFJ57xuQ.rMpjFoQEP/rIP/qXb/IemrQpgItGZhW'
WHERE password_hash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LnTv23WLX5W';
