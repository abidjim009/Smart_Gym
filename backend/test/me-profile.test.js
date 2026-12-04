import express from 'express';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('../src/db.js', () => ({
  pool: { query },
  parseJson: vi.fn((value) => value)
}));

import meRoutes from '../src/routes/me.js';

describe('PUT /api/me/profile', () => {
  let server;
  let origin;
  let previousJwtSecret;

  beforeEach(async () => {
    previousJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-secret';
    query.mockReset().mockResolvedValue([[
      { gender: 'female', heightCm: 165, weightKg: 60, trainingDays: [1, 3, 5] }
    ], []]);

    const app = express();
    app.use(express.json());
    app.use('/api/me', meRoutes);

    server = await new Promise((resolve, reject) => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
      listener.once('error', reject);
    });
    origin = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      server = undefined;
    }

    if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousJwtSecret;
  });

  it('updates profile preferences without creating an empty health screening', async () => {
    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET);
    const response = await fetch(`${origin}/api/me/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        gender: 'female',
        heightCm: 165,
        weightKg: 60,
        goal: 'build_strength',
        experience: 'new',
        equipment: 'home_basics',
        daysPerWeek: 3,
        trainingDays: [1, 3, 5],
        minutesPerSession: 30
      })
    });

    expect(response.status).toBe(200);
    expect(query.mock.calls.some(([sql]) => sql.includes('INSERT INTO health_screenings'))).toBe(false);
  });
});
