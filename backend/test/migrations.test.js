// Runtime validation coverage for: legacy databases receive the username schema migration.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('../src/db.js', () => ({ pool: { query } }));

import { runMigrations } from '../src/migrations.js';

describe('runMigrations', () => {
  beforeEach(() => {
    query.mockReset().mockImplementation(async (sql) => {
      if (sql.includes('information_schema.COLUMNS')) return [[]];
      if (sql.includes('information_schema.STATISTICS')) return [[]];
      if (sql.includes('GROUP BY username')) return [[]];
      return [{}];
    });
  });

  it('adds username and a unique index when they are missing', async () => {
    await runMigrations();

    const statements = query.mock.calls.map(([sql]) => sql);
    expect(statements).toContain('ALTER TABLE users ADD COLUMN username VARCHAR(30) NULL AFTER email');
    expect(statements).toContain('ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)');
    expect(statements.some((sql) => sql.includes('ADD COLUMN IF NOT EXISTS training_days JSON NULL'))).toBe(true);
    expect(statements.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS chat_history'))).toBe(true);
  });

  it('does not re-add username or its unique index when they already exist', async () => {
    query.mockImplementation(async (sql) => {
      if (sql.includes('information_schema.COLUMNS')) return [[{ column_name: 'username' }]];
      if (sql.includes('information_schema.STATISTICS')) return [[{ index_name: 'uq_users_username' }]];
      return [{}];
    });

    await runMigrations();

    const statements = query.mock.calls.map(([sql]) => sql);
    expect(statements.some((sql) => sql.includes('ALTER TABLE users'))).toBe(false);
  });

  it('reports existing duplicate usernames before adding the unique index', async () => {
    query.mockImplementation(async (sql) => {
      if (sql.includes('information_schema.COLUMNS')) return [[{ column_name: 'username' }]];
      if (sql.includes('information_schema.STATISTICS')) return [[]];
      if (sql.includes('GROUP BY username')) return [[{ username: 'duplicate' }]];
      return [{}];
    });

    await expect(runMigrations()).rejects.toThrow('duplicate usernames');
  });
});
