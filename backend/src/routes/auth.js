import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { parseJson, pool } from '../db.js';

const router = Router();
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_SECONDS = 30;

const registerSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  username: z.string().trim().min(3).max(30).regex(/^[A-Za-z0-9._-]+$/).transform((value) => value.toLowerCase()),
  password: z.string().min(6),
  displayName: z.string().trim().min(1).max(100),
  age: z.number().int().min(16).max(100).optional(),
  birthYear: z.number().int().min(1920).max(new Date().getFullYear() - 16).optional(),
  gender: z.enum(['male', 'female']).optional(),
  heightCm: z.number().min(100).max(250).optional(),
  weightKg: z.number().min(30).max(300).optional(),
  goal: z.enum(['build_strength', 'lose_weight', 'move_more', 'stay_mobile', 'recover']).optional(),
  equipment: z.enum(['none', 'home_basics', 'full_gym']).optional(),
  units: z.enum(['kg', 'lb']).optional(),
  timeZone: z.string().max(64).optional(),
  locale: z.string().max(16).optional()
});

async function createAccountRecords(connection, userId, profile) {
  const { gender, heightCm, weightKg, goal, equipment } = profile;
  await connection.query(
    `INSERT INTO profiles (user_id, gender, height_cm, weight_kg, goal, experience, equipment, days_per_week, minutes_per_session)
     VALUES (?, ?, ?, ?, ?, 'new', ?, 4, 30)`,
    [userId, gender, heightCm, weightKg, goal, equipment]
  );
  await connection.query('INSERT INTO body_metrics (user_id, weight, recorded_at) VALUES (?, ?, CURDATE())', [userId, weightKg]);
  await connection.query('INSERT IGNORE INTO reminder_settings (user_id) VALUES (?)', [userId]);
  await connection.query('INSERT IGNORE INTO subscriptions (user_id, plan, status) VALUES (?, "free", "active")', [userId]);
  await connection.query(
    'INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)',
    [userId, 'Welcome to Smart Gym', 'Your athlete profile is ready. Check your Today plan or test the AI Camera Coach.']
  );
  await connection.query('INSERT INTO audit (user_id, action) VALUES (?, ?)', [userId, 'ATHLETE_REGISTERED']);
}

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Check your details: usernames need 3–30 letters, numbers, dots, underscores, or hyphens, and athletes must be at least 16.' });
  }

  const currentYear = new Date().getFullYear();
  const {
    email, username, password, displayName, age, birthYear,
    gender = 'male', heightCm = 175, weightKg = 70,
    goal = 'build_strength', equipment = 'none', units = 'kg',
    timeZone = 'UTC', locale = 'en'
  } = parsed.data;
  const resolvedBirthYear = birthYear || (age ? currentYear - age : currentYear - 23);

  let connection;
  try {
    const hash = await bcrypt.hash(password, 10);
    const verifyToken = crypto.randomBytes(24).toString('hex');
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [existingEmail] = await connection.query(
      'SELECT id, password_hash FROM users WHERE email = ?',
      [email]
    );
    let userId;
    if (existingEmail.length) {
      userId = existingEmail[0].id;
      const [[existingProfile]] = await connection.query('SELECT id FROM profiles WHERE user_id = ?', [userId]);
      if (existingProfile) {
        await connection.rollback();
        return res.status(409).json({ error: 'This email is already registered. Please sign in.' });
      }

      const [existingUsername] = await connection.query('SELECT id FROM users WHERE username = ?', [username]);
      if (existingUsername.some((user) => user.id !== userId)) {
        await connection.rollback();
        return res.status(409).json({ error: 'That username is already taken. Please choose another.' });
      }
      if (!(await bcrypt.compare(password, existingEmail[0].password_hash))) {
        await connection.rollback();
        return res.status(409).json({ error: 'This email is already registered. Please sign in.' });
      }

      await connection.query(
        `UPDATE users SET username = ?, display_name = ?, birth_year = ?, units = ?, time_zone = ?, locale = ?
         WHERE id = ?`,
        [username, displayName, resolvedBirthYear, units, timeZone, locale, userId]
      );
    } else {
      const [existingUsername] = await connection.query('SELECT id FROM users WHERE username = ?', [username]);
      if (existingUsername.length) {
        await connection.rollback();
        return res.status(409).json({ error: 'That username is already taken. Please choose another.' });
      }

      const [result] = await connection.query(
        `INSERT INTO users (email, username, password_hash, display_name, birth_year, units, time_zone, locale, verify_token, gym_access_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [email, username, hash, displayName, resolvedBirthYear, units, timeZone, locale, verifyToken]
      );
      userId = result.insertId;
    }

    await createAccountRecords(connection, userId, { gender, heightCm, weightKg, goal, equipment });
    const token = jwt.sign({ id: userId, email, role: 'member' }, process.env.JWT_SECRET, { expiresIn: '14d' });
    await connection.commit();

    res.status(201).json({
      token,
      user: { id: userId, email, username, displayName, role: 'member', units, timeZone, locale, birthYear: resolvedBirthYear, age: currentYear - resolvedBirthYear },
      profile: { onboarded: true, gender, heightCm, weightKg, goal, equipment, experience: 'new', daysPerWeek: 4, minutesPerSession: 30 }
    });
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Account registration rollback failed.', rollbackError);
      }
    }
    console.error('Account registration failed.', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'That username or email is already in use.' });
    }
    const errorCode = /^[A-Z0-9_]+$/.test(err.code || '') ? err.code : 'UNEXPECTED_ERROR';
    res.status(500).json({ error: `Account registration failed (${errorCode}). Check the backend terminal.` });
  } finally {
    if (connection) connection.release();
  }
});

router.post('/login', async (req, res) => {
  const identifier = String(req.body?.identifier || req.body?.email || '').trim();
  const { password } = req.body || {};
  if (!identifier || typeof password !== 'string' || !password) return res.status(400).json({ error: 'Username or email and password are required.' });
  try {
    const normalizedIdentifier = identifier.toLowerCase();
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE email = ? OR username = ? LIMIT 2',
      [normalizedIdentifier, normalizedIdentifier]
    );
    let user = rows[0];
    if (!user && rows.length === 0) {
      const [legacyNames] = await pool.query(
        'SELECT * FROM users WHERE username IS NULL AND LOWER(display_name) = LOWER(?) LIMIT 2',
        [identifier]
      );
      if (legacyNames.length > 1) {
        return res.status(401).json({ error: 'This name matches multiple accounts. Sign in with your email or unique username.' });
      }
      user = legacyNames[0];
    }
    if (!user) return res.status(401).json({ error: 'Invalid username/email or password.' });

    if (user.role === 'member' && user.gym_access_status === 'pending') {
      return res.status(403).json({ error: 'Your account is waiting for gym admin authorization.' });
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const retryAfter = Math.max(1, Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 1000));
      return res.status(423)
        .set('Retry-After', String(retryAfter))
        .json({ error: `Too many failed password attempts. Try again in ${retryAfter} seconds.`, retryAfter });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      const attempts = (user.failed_attempts || 0) + 1;
      const lockUntil = attempts >= MAX_LOGIN_ATTEMPTS
        ? new Date(Date.now() + LOGIN_LOCK_SECONDS * 1000)
        : null;
      await pool.query('UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?', [attempts, lockUntil, user.id]);
      await pool.query('INSERT INTO audit (user_id, action) VALUES (?, ?)', [user.id, 'LOGIN_FAILED']);
      if (lockUntil) {
        return res.status(423)
          .set('Retry-After', String(LOGIN_LOCK_SECONDS))
          .json({ error: `Too many failed password attempts. Try again in ${LOGIN_LOCK_SECONDS} seconds.`, retryAfter: LOGIN_LOCK_SECONDS });
      }
      return res.status(401).json({ error: 'Invalid username/email or password.' });
    }

    await pool.query('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);
    await pool.query('INSERT INTO audit (user_id, action) VALUES (?, ?)', [user.id, 'LOGIN_SUCCESS']);

    const [[profile]] = await pool.query(
      'SELECT gender, height_cm AS heightCm, weight_kg AS weightKg, goal, experience, equipment, days_per_week AS daysPerWeek, training_days AS trainingDays, minutes_per_session AS minutesPerSession FROM profiles WHERE user_id = ?',
      [user.id]
    );
    if (profile) profile.trainingDays = parseJson(profile.trainingDays, []);

    const currentYear = new Date().getFullYear();
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '14d' });
    res.json({
      token,
      user: { id: user.id, email: user.email, username: user.username, displayName: user.display_name, role: user.role, units: user.units, timeZone: user.time_zone, locale: user.locale, birthYear: user.birth_year, age: currentYear - user.birth_year },
      profile: profile || null
    });
  } catch (err) {
    console.error('Login failed.', err);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

router.get('/verify', async (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).json({ error: 'Verification token required.' });
  try {
    const [result] = await pool.query('UPDATE users SET email_verified = 1, verify_token = NULL WHERE verify_token = ?', [String(token)]);
    if (!result.affectedRows) return res.status(400).json({ error: 'Invalid or already used token.' });
    res.json({ ok: true, message: 'Email verified.' });
  } catch (err) {
    console.error('Email verification failed.', err);
    res.status(500).json({ error: 'Email verification failed. Please try again.' });
  }
});

router.post('/forgot', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'Email required.' });
  try {
    const resetToken = crypto.randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 60 * 60000);
    await pool.query('UPDATE users SET reset_token = ?, reset_expires = ? WHERE email = ?', [resetToken, expires, email]);
    res.json({ ok: true, message: 'If that email exists, a reset token has been generated.' });
  } catch (err) {
    console.error('Password reset request failed.', err);
    res.status(500).json({ error: 'Password reset request failed. Please try again.' });
  }
});

router.post('/reset', async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || typeof newPassword !== 'string' || newPassword.length < 6) return res.status(400).json({ error: 'Valid token and password (min 6 chars) required.' });
  try {
    const [rows] = await pool.query('SELECT id FROM users WHERE reset_token = ? AND reset_expires > NOW()', [token]);
    if (!rows.length) return res.status(400).json({ error: 'Invalid or expired reset token.' });
    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires = NULL, failed_attempts = 0, locked_until = NULL WHERE id = ?', [hash, rows[0].id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('Password reset failed.', err);
    res.status(500).json({ error: 'Password reset failed. Please try again.' });
  }
});

export default router;
