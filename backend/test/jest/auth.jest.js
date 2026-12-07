import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// ---- Mock the database layer (must happen before auth.js is imported) ----
const query = jest.fn();
const getConnection = jest.fn();
const connection = {
  query: jest.fn(),
  beginTransaction: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn()
};
const parseJson = (value, fallback = null) => {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
};
jest.unstable_mockModule('../../src/db.js', () => ({ pool: { query, getConnection }, parseJson }));

const { default: authRoutes } = await import('../../src/routes/auth.js');
const { default: adminRoutes } = await import('../../src/routes/admin.js');
const { requireAuth } = await import('../../src/middleware/auth.js');

// ---- Helpers ----
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

// Answer a query by the first SQL fragment it contains; anything unmatched returns an empty OK packet.
function answer(mockFn, table) {
  mockFn.mockImplementation(async (sql) => {
    for (const [fragment, result] of table) if (sql.includes(fragment)) return result;
    return [{}];
  });
}

const validRegistration = {
  email: 'Abid@Example.com',
  username: 'Abid_01',
  password: 'secret123',
  displayName: 'Abid',
  age: 23
};

beforeAll(() => {
  process.env.JWT_SECRET = 'test-secret';
  jest.spyOn(console, 'error').mockImplementation(() => {}); // keep route error logs out of test output
});

beforeEach(() => {
  getConnection.mockResolvedValue(connection);
});

// ================= POST /api/auth/register =================
describe('POST /api/auth/register', () => {
  it.each([
    ['username too short', { username: 'ab' }],
    ['username with spaces', { username: 'bad name' }],
    ['invalid email', { email: 'not-an-email' }],
    ['password under 6 chars', { password: '12345' }],
    ['underage (15)', { age: 15 }],
    ['missing displayName', { displayName: undefined }]
  ])('400 for %s, and never touches the DB', async (_label, override) => {
    const res = await request(app).post('/api/auth/register').send({ ...validRegistration, ...override });
    expect(res.status).toBe(400);
    expect(getConnection).not.toHaveBeenCalled();
  });

  it('201 creates the account, lowercases email/username, returns a valid JWT', async () => {
    answer(connection.query, [
      ['FROM users WHERE email', [[]]],
      ['FROM users WHERE username', [[]]],
      ['INSERT INTO users', [{ insertId: 7 }]]
    ]);

    const res = await request(app).post('/api/auth/register').send(validRegistration);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ id: 7, email: 'abid@example.com', username: 'abid_01' });
    const payload = jwt.verify(res.body.token, 'test-secret');
    expect(payload).toMatchObject({ id: 7, email: 'abid@example.com', role: 'member' });
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('never stores the plain-text password', async () => {
    answer(connection.query, [
      ['FROM users WHERE email', [[]]],
      ['FROM users WHERE username', [[]]],
      ['INSERT INTO users', [{ insertId: 7 }]]
    ]);
    await request(app).post('/api/auth/register').send(validRegistration);

    const insert = connection.query.mock.calls.find(([sql]) => sql.includes('INSERT INTO users'));
    const params = insert[1];
    expect(params).not.toContain('secret123');
    expect(params.some((p) => typeof p === 'string' && p.startsWith('$2'))).toBe(true); // bcrypt hash
  });

  it('409 when the email already has a profile', async () => {
    answer(connection.query, [
      ['FROM users WHERE email', [[{ id: 1, password_hash: 'x' }]]],
      ['FROM profiles WHERE user_id', [[{ id: 9 }]]]
    ]);
    const res = await request(app).post('/api/auth/register').send(validRegistration);
    expect(res.status).toBe(409);
    expect(connection.rollback).toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalled();
  });

  it('409 when the username is taken', async () => {
    answer(connection.query, [
      ['FROM users WHERE email', [[]]],
      ['FROM users WHERE username', [[{ id: 2 }]]]
    ]);
    const res = await request(app).post('/api/auth/register').send(validRegistration);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/username/i);
  });

  it('409 on a duplicate-key race (ER_DUP_ENTRY)', async () => {
    connection.query.mockRejectedValue(Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }));
    const res = await request(app).post('/api/auth/register').send(validRegistration);
    expect(res.status).toBe(409);
    expect(connection.rollback).toHaveBeenCalled();
  });

  it('500 on an unexpected DB error, with rollback and connection release', async () => {
    connection.query.mockRejectedValue(Object.assign(new Error('boom'), { code: 'ECONNRESET' }));
    const res = await request(app).post('/api/auth/register').send(validRegistration);
    expect(res.status).toBe(500);
    expect(res.body.error).toContain('ECONNRESET');
    expect(connection.rollback).toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalled();
  });

  it('completes a half-registered account only with the original password', async () => {
    answer(connection.query, [
      ['FROM users WHERE email', [[{ id: 8, password_hash: bcrypt.hashSync('secret123', 4) }]]],
      ['FROM profiles WHERE user_id', [[]]],
      ['FROM users WHERE username', [[]]]
    ]);
    const completed = await request(app).post('/api/auth/register').send(validRegistration);
    expect(completed.status).toBe(201);

    connection.query.mockReset();
    answer(connection.query, [
      ['FROM users WHERE email', [[{ id: 8, password_hash: bcrypt.hashSync('secret123', 4) }]]],
      ['FROM profiles WHERE user_id', [[]]],
      ['FROM users WHERE username', [[]]]
    ]);
    const rejected = await request(app).post('/api/auth/register').send({ ...validRegistration, password: 'wrongpass' });
    expect(rejected.status).toBe(409);
  });

  it.each([16, 100])('accepts age %s', async (age) => {
    answer(connection.query, [['FROM users WHERE email', [[]]], ['FROM users WHERE username', [[]]], ['INSERT INTO users', [{ insertId: age }]]]);
    expect((await request(app).post('/api/auth/register').send({ ...validRegistration, age })).status).toBe(201);
  });

  it('rejects age 101 and birthYear takes precedence over age', async () => {
    expect((await request(app).post('/api/auth/register').send({ ...validRegistration, age: 101 })).status).toBe(400);
    answer(connection.query, [['FROM users WHERE email', [[]]], ['FROM users WHERE username', [[]]], ['INSERT INTO users', [{ insertId: 9 }]]]);
    const res = await request(app).post('/api/auth/register').send({ ...validRegistration, age: 16, birthYear: 1990 });
    expect(res.status).toBe(201);
    const insert = connection.query.mock.calls.find(([sql]) => sql.includes('INSERT INTO users'));
    expect(insert[1]).toContain(1990);
  });
});

// ================= POST /api/auth/login =================
describe('POST /api/auth/login', () => {
  const password = 'correct-horse';
  const userRow = (over = {}) => ({
    id: 5, email: 'abid@example.com', username: 'abid_01', display_name: 'Abid', role: 'member',
    password_hash: bcrypt.hashSync(password, 4), units: 'kg', time_zone: 'UTC', locale: 'en',
    birth_year: 2003, failed_attempts: 0, locked_until: null, ...over
  });

  it('400 when identifier or password is missing', async () => {
    expect((await request(app).post('/api/auth/login').send({ password })).status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({ identifier: 'abid_01' })).status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('200 logs in by email (case-insensitive) and returns a valid JWT', async () => {
    answer(query, [
      ['FROM users WHERE email', [[userRow()]]],
      ['FROM profiles', [[{ gender: 'male', trainingDays: '["mon","wed"]' }]]]
    ]);
    const res = await request(app).post('/api/auth/login').send({ identifier: 'ABID@Example.com', password });

    expect(res.status).toBe(200);
    expect(jwt.verify(res.body.token, 'test-secret')).toMatchObject({ id: 5, role: 'member' });
    expect(res.body.profile.trainingDays).toEqual(['mon', 'wed']);
    const lookup = query.mock.calls.find(([sql]) => sql.includes('FROM users WHERE email'));
    expect(lookup[1]).toEqual(['abid@example.com', 'abid@example.com']);
  });

  it('accepts the legacy "email" field as the identifier', async () => {
    answer(query, [['FROM users WHERE email', [[userRow()]]], ['FROM profiles', [[]]]]);
    const res = await request(app).post('/api/auth/login').send({ email: 'abid@example.com', password });
    expect(res.status).toBe(200);
  });

  it('401 for an unknown user', async () => {
    answer(query, [['FROM users WHERE email', [[]]], ['username IS NULL', [[]]]]);
    const res = await request(app).post('/api/auth/login').send({ identifier: 'ghost', password });
    expect(res.status).toBe(401);
  });

  it('401 + failed_attempts incremented on a wrong password', async () => {
    answer(query, [['FROM users WHERE email', [[userRow({ failed_attempts: 1 })]]]]);
    const res = await request(app).post('/api/auth/login').send({ identifier: 'abid_01', password: 'wrong' });

    expect(res.status).toBe(401);
    const update = query.mock.calls.find(([sql]) => sql.includes('SET failed_attempts'));
    expect(update[1]).toEqual([2, null, 5]);
  });

  it('locks the account on the 5th failed attempt', async () => {
    answer(query, [['FROM users WHERE email', [[userRow({ failed_attempts: 4 })]]]]);
    await request(app).post('/api/auth/login').send({ identifier: 'abid_01', password: 'wrong' });

    const update = query.mock.calls.find(([sql]) => sql.includes('SET failed_attempts'));
    expect(update[1][0]).toBe(5);
    expect(update[1][1]).toBeInstanceOf(Date);
    expect(update[1][1].getTime()).toBeGreaterThan(Date.now());
  });

  it('423 while locked, even with the correct password', async () => {
    const future = new Date(Date.now() + 10 * 60000);
    answer(query, [['FROM users WHERE email', [[userRow({ locked_until: future })]]]]);
    const res = await request(app).post('/api/auth/login').send({ identifier: 'abid_01', password });
    expect(res.status).toBe(423);
  });

  it('allows login again once locked_until has passed, and resets the counter', async () => {
    const past = new Date(Date.now() - 60000);
    answer(query, [['FROM users WHERE email', [[userRow({ failed_attempts: 5, locked_until: past })]]], ['FROM profiles', [[]]]]);
    const res = await request(app).post('/api/auth/login').send({ identifier: 'abid_01', password });
    expect(res.status).toBe(200);
    expect(query.mock.calls.some(([sql]) => sql.includes('failed_attempts = 0'))).toBe(true);
  });

  it('500 when the database throws', async () => {
    query.mockRejectedValue(new Error('db down'));
    const res = await request(app).post('/api/auth/login').send({ identifier: 'abid_01', password });
    expect(res.status).toBe(500);
    expect(res.body.error).not.toContain('db down');
  });

  it('falls back to a unique legacy display name', async () => {
    answer(query, [
      ['FROM users WHERE email', [[]]],
      ['username IS NULL', [[userRow({ username: null, display_name: 'Legacy User' })]]],
      ['FROM profiles', [[]]]
    ]);
    expect((await request(app).post('/api/auth/login').send({ identifier: 'legacy user', password })).status).toBe(200);
  });

  it('rejects ambiguous legacy display names', async () => {
    answer(query, [['FROM users WHERE email', [[]]], ['username IS NULL', [[userRow(), userRow({ id: 6 })]]]]);
    expect((await request(app).post('/api/auth/login').send({ identifier: 'Abid', password })).status).toBe(401);
  });

  it.each([123, { value: 'password' }])('400 for a non-string password', async (nonStringPassword) => {
    expect((await request(app).post('/api/auth/login').send({ identifier: 'abid_01', password: nonStringPassword })).status).toBe(400);
  });
});

// ================= GET /api/auth/verify =================
describe('GET /api/auth/verify', () => {
  it('400 without a token', async () => {
    expect((await request(app).get('/api/auth/verify')).status).toBe(400);
  });
  it('400 for an unknown or already-used token', async () => {
    query.mockResolvedValue([{ affectedRows: 0 }]);
    expect((await request(app).get('/api/auth/verify?token=nope')).status).toBe(400);
  });
  it('200 for a valid token', async () => {
    query.mockResolvedValue([{ affectedRows: 1 }]);
    const res = await request(app).get('/api/auth/verify?token=abc');
    expect(res.status).toBe(200);
    expect(query.mock.calls[0][1]).toEqual(['abc']);
  });
});

// ================= POST /api/auth/forgot =================
describe('POST /api/auth/forgot', () => {
  it('400 without an email', async () => {
    expect((await request(app).post('/api/auth/forgot').send({})).status).toBe(400);
  });
  it('200 with the same generic message whether or not the email exists', async () => {
    query.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const known = await request(app).post('/api/auth/forgot').send({ email: 'abid@example.com' });
    query.mockResolvedValueOnce([{ affectedRows: 0 }]);
    const unknown = await request(app).post('/api/auth/forgot').send({ email: 'ghost@example.com' });
    expect(known.status).toBe(200);
    expect(unknown.body).toEqual(known.body);
  });
  it('stores a 48-char hex token with a ~1 hour expiry', async () => {
    query.mockResolvedValue([{ affectedRows: 1 }]);
    await request(app).post('/api/auth/forgot').send({ email: 'abid@example.com' });
    const [token, expires] = query.mock.calls[0][1];
    expect(token).toMatch(/^[0-9a-f]{48}$/);
    const minutes = (expires.getTime() - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(55);
    expect(minutes).toBeLessThanOrEqual(60);
  });
});

// ================= POST /api/auth/reset =================
describe('POST /api/auth/reset', () => {
  it.each([
    ['no token', { newPassword: 'newpass1' }],
    ['no password', { token: 't' }],
    ['password under 6 chars', { token: 't', newPassword: '12345' }]
  ])('400 for %s', async (_label, body) => {
    expect((await request(app).post('/api/auth/reset').send(body)).status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('400 for an invalid or expired token', async () => {
    query.mockResolvedValue([[]]);
    expect((await request(app).post('/api/auth/reset').send({ token: 'bad', newPassword: 'newpass1' })).status).toBe(400);
  });

  it('200 saves a bcrypt hash and clears the reset token', async () => {
    answer(query, [['SELECT id FROM users WHERE reset_token', [[{ id: 3 }]]]]);
    const res = await request(app).post('/api/auth/reset').send({ token: 'good', newPassword: 'newpass1' });

    expect(res.status).toBe(200);
    const update = query.mock.calls.find(([sql]) => sql.includes('UPDATE users SET password_hash'));
    expect(update[0]).toContain('reset_token = NULL');
    expect(await bcrypt.compare('newpass1', update[1][0])).toBe(true);
    expect(update[1][1]).toBe(3);
    expect(update[0]).toContain('failed_attempts = 0');
    expect(update[0]).toContain('locked_until = NULL');
  });

  it.each(['/verify', '/forgot', '/reset'])('%s returns 500 when the DB fails', async (route) => {
    query.mockRejectedValue(new Error('db down'));
    const response = route === '/verify'
      ? await request(app).get('/api/auth/verify?token=t')
      : route === '/forgot'
        ? await request(app).post('/api/auth/forgot').send({ email: 'a@example.com' })
        : await request(app).post('/api/auth/reset').send({ token: 't', newPassword: 'newpass1' });
    expect(response.status).toBe(500);
    expect(response.body.error).not.toContain('db down');
  });
});

describe('requireAuth middleware', () => {
  const protectedApp = express();
  protectedApp.get('/protected', requireAuth, (_req, res) => res.json({ ok: true }));

  it.each([
    ['no header', undefined],
    ['malformed header', 'Token abc'],
    ['wrong secret', `Bearer ${jwt.sign({ id: 1 }, 'wrong-secret')}`],
    ['expired token', `Bearer ${jwt.sign({ id: 1 }, 'test-secret', { expiresIn: -1 })}`]
  ])('401 for %s', async (_label, authorization) => {
    const req = request(protectedApp).get('/protected');
    if (authorization) req.set('Authorization', authorization);
    expect((await req).status).toBe(401);
  });

  it('allows a valid token', async () => {
    const token = jwt.sign({ id: 1, role: 'member' }, 'test-secret');
    expect((await request(protectedApp).get('/protected').set('Authorization', `Bearer ${token}`)).status).toBe(200);
  });
});

describe('admin authorization', () => {
  const adminApp = express();
  adminApp.use(express.json());
  adminApp.use('/api', adminRoutes);
  const token = (role) => jwt.sign({ id: 1, role }, 'test-secret');

  it.each([
    ['PUT', '/api/admin/rules/squat'],
    ['GET', '/api/admin/usage'],
    ['GET', '/api/admin/exercises']
  ])('returns 403 for a member on %s %s', async (method, route) => {
    const response = method === 'PUT'
      ? await request(adminApp).put(route).set('Authorization', `Bearer ${token('member')}`).send({})
      : await request(adminApp).get(route).set('Authorization', `Bearer ${token('member')}`);
    expect(response.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });

  it('permits an admin to update a rule', async () => {
    answer(query, [['SELECT * FROM exercise_rules', [[{ rule_json: '{}'}]]]]);
    const response = await request(adminApp).put('/api/admin/rules/squat').set('Authorization', `Bearer ${token('admin')}`).send({ sets: 3 });
    expect(response.status).toBe(200);
  });
});
