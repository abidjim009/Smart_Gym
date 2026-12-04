import { pool } from './db.js';

async function columnExists(tableName, columnName) {
  const [rows] = await pool.query(
    `SELECT 1
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND COLUMN_NAME = ?
     LIMIT 1`,
    [tableName, columnName]
  );
  return rows.length > 0;
}

async function hasUniqueSingleColumnIndex(tableName, columnName) {
  const [rows] = await pool.query(
    `SELECT INDEX_NAME
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND COLUMN_NAME = ?
       AND NON_UNIQUE = 0
     GROUP BY INDEX_NAME
     HAVING COUNT(*) = 1 AND MAX(SEQ_IN_INDEX) = 1`,
    [tableName, columnName]
  );
  return rows.length > 0;
}

async function ensureUsernameMigration() {
  if (!(await columnExists('users', 'username'))) {
    await pool.query('ALTER TABLE users ADD COLUMN username VARCHAR(30) NULL AFTER email');
  }

  if (!(await hasUniqueSingleColumnIndex('users', 'username'))) {
    const [duplicates] = await pool.query(
      `SELECT username
       FROM users
       WHERE username IS NOT NULL
       GROUP BY username
       HAVING COUNT(*) > 1
       LIMIT 1`
    );
    if (duplicates.length) {
      throw new Error('Cannot add the unique username index because duplicate usernames already exist.');
    }
    await pool.query('ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)');
  }
}

export async function runMigrations() {
  await ensureUsernameMigration();
  await pool.query(
    `ALTER TABLE profiles
     ADD COLUMN IF NOT EXISTS gender VARCHAR(10) NOT NULL DEFAULT 'male',
     ADD COLUMN IF NOT EXISTS height_cm DECIMAL(5,2) NOT NULL DEFAULT 175,
     ADD COLUMN IF NOT EXISTS weight_kg DECIMAL(6,2) NOT NULL DEFAULT 70,
     ADD COLUMN IF NOT EXISTS training_days JSON NULL`
  );
}
