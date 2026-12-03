-- Run once on databases created before username sign-in was added.
ALTER TABLE users
  ADD COLUMN username VARCHAR(30) NULL AFTER email,
  ADD UNIQUE KEY uq_users_username (username);
