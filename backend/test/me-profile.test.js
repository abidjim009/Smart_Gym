import express from 'express';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('../src/db.js', () => ({
  pool: { query },
  parseJson: vi.fn((value) => value)
}));

import meRoutes from '../src/routes/me.js';

describe('/api/me account data', () => {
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

  it('includes saved chat exchanges in the account data export', async () => {
    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET);
    const response = await fetch(`${origin}/api/me/export`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toHaveProperty('chatHistory');
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('FROM chat_history WHERE user_id = ?'),
      [42]
    );
  });

  it('rejects invalid weight check-ins before writing to the database', async () => {
    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET);
    const response = await fetch(`${origin}/api/me/body-metrics`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ weight: 71, recordedAt: '2026-02-30' })
    });

    expect(response.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('saves a weight check-in and syncs the latest weight to the profile', async () => {
    query.mockReset()
      .mockResolvedValueOnce([{ insertId: 9 }, []])
      .mockResolvedValueOnce([[{ weight: 72.5 }], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]);
    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET);
    const response = await fetch(`${origin}/api/me/body-metrics`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ weight: 72.5, recordedAt: '2026-03-10' })
    });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.metric).toEqual({ id: 9, weight: 72.5, waist: null, recordedAt: '2026-03-10' });
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('INSERT INTO body_metrics'),
      [42, 72.5, null, '2026-03-10']
    );
    expect(query).toHaveBeenNthCalledWith(
      3,
      'UPDATE profiles SET weight_kg = ? WHERE user_id = ?',
      [72.5, 42]
    );
  });

  it('edits only the authenticated user’s weight check-in', async () => {
    query.mockReset()
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce([[{ weight: 71 }], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]);
    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET);
    const response = await fetch(`${origin}/api/me/body-metrics/9`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ weight: 71, recordedAt: '2026-03-11' })
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.metric).toEqual({ id: 9, weight: 71, waist: null, recordedAt: '2026-03-11' });
    expect(query).toHaveBeenCalledWith(
      'UPDATE body_metrics SET weight = ?, recorded_at = ? WHERE id = ? AND user_id = ?',
      [71, '2026-03-11', 9, 42]
    );
  });

  it('returns not found when an edited check-in does not belong to the user', async () => {
    query.mockReset().mockResolvedValueOnce([{ affectedRows: 0 }, []]);
    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET);
    const response = await fetch(`${origin}/api/me/body-metrics/9`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ weight: 71, recordedAt: '2026-03-11' })
    });

    expect(response.status).toBe(404);
    expect(query).toHaveBeenCalledTimes(1);
  });
});
