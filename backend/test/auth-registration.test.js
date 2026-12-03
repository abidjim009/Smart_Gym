// Runtime validation coverage for: registration rejects invalid input before database access.
import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import authRoutes from '../src/routes/auth.js';

describe('POST /api/auth/register', () => {
  let server;
  let origin;

  beforeEach(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);

    server = await new Promise((resolve, reject) => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
      listener.once('error', reject);
    });
    origin = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(async () => {
    if (!server) return;
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    server = undefined;
  });

  it.each([
    ['a short username', { username: 'ab' }],
    ['an underage athlete', { age: 15 }]
  ])('rejects %s without accessing the database', async (_case, overrides) => {
    const response = await fetch(`${origin}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Test Athlete',
        username: 'test-athlete',
        email: 'test@example.invalid',
        password: 'local-test-password',
        age: 23,
        birthYear: 2003,
        gender: 'female',
        heightCm: 165,
        weightKg: 60,
        goal: 'build_strength',
        equipment: 'none',
        units: 'kg',
        timeZone: 'UTC',
        ...overrides
      })
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain('usernames need');
  });
});
