import { pool } from './db.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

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

async function applyGymManagementMigration() {
  const migrationPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '../database/migrations/add_gym_management.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');
  const statements = sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await pool.query(statement);
  }
}

export async function runMigrations() {
  await ensureUsernameMigration();
  await pool.query(
    `ALTER TABLE profiles
     ADD COLUMN IF NOT EXISTS gender VARCHAR(10) NOT NULL DEFAULT 'male',
     ADD COLUMN IF NOT EXISTS height_cm DECIMAL(5,2) NOT NULL DEFAULT 175,
     ADD COLUMN IF NOT EXISTS weight_kg DECIMAL(6,2) NOT NULL DEFAULT 70,
     ADD COLUMN IF NOT EXISTS training_days JSON NULL,
     ADD COLUMN IF NOT EXISTS avatar_photo LONGTEXT NULL`
  );
  await pool.query(
    `CREATE TABLE IF NOT EXISTS chat_history (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id INT UNSIGNED NOT NULL,
      user_message TEXT NOT NULL,
      assistant_message TEXT NOT NULL,
      source VARCHAR(50) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_chat_history_user_id (user_id, id),
      CONSTRAINT fk_chat_history_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB`
  );
  await applyGymManagementMigration();
}
