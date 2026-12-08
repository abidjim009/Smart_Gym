import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireGymMode } from '../middleware/auth.js';

const router = Router();
router.use(requireGymMode);

const registerSchema = z.object({
  gymName: z.string().trim().min(2).max(120),
  displayName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(6),
  inviteCode: z.string().trim().min(1).max(120)
});

function issueToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '14d' });
}

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter a gym name, staff name, valid email, password, and invite code.' });
  if (!process.env.GYM_REGISTRATION_CODE || parsed.data.inviteCode !== process.env.GYM_REGISTRATION_CODE) {
    return res.status(403).json({ error: 'That gym invite code is invalid.' });
  }

  const { gymName, displayName, email, password } = parsed.data;
  try {
    const [[existing]] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) return res.status(409).json({ error: 'An account with that email already exists. Use gym staff sign in.' });
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (email, password_hash, display_name, role, gym_access_status, email_verified)
       VALUES (?, ?, ?, 'trainer', 'pending', 1)`,
      [email, hash, displayName]
    );
    await pool.query('INSERT INTO profiles (user_id, onboarded) VALUES (?, 0)', [result.insertId]);
    await pool.query('INSERT INTO subscriptions (user_id, plan, status) VALUES (?, "free", "active")', [result.insertId]);
    await pool.query('INSERT INTO audit (user_id, action) VALUES (?, ?)', [result.insertId, `GYM_STAFF_REGISTERED:${gymName}`]);
    const user = { id: result.insertId, email, displayName, role: 'trainer', gymAccessStatus: 'pending' };
    res.status(202).json({ pending: true, message: 'Staff account created. An admin must authorize it before you can sign in.', user });
  } catch (error) {
    console.error('Gym staff registration failed.', error);
    res.status(500).json({ error: 'Gym staff registration failed. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  const identifier = String(req.body?.identifier || req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password;
  if (!identifier || typeof password !== 'string' || !password) return res.status(400).json({ error: 'Staff email and password are required.' });
  try {
    const [rows] = await pool.query(
      `SELECT id, email, display_name AS displayName, password_hash AS passwordHash, role, gym_access_status AS gymAccessStatus
       FROM users WHERE (email = ? OR username = ?) AND role IN ('admin', 'trainer', 'maintenance', 'frontdesk') LIMIT 1`,
      [identifier, identifier]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: 'Invalid gym staff credentials.' });
    if (user.role !== 'admin' && user.gymAccessStatus !== 'approved') {
      return res.status(403).json({ error: 'This staff account is waiting for admin authorization.' });
    }
    await pool.query('INSERT INTO audit (user_id, action) VALUES (?, ?)', [user.id, 'GYM_STAFF_LOGIN']);
    const safeUser = { id: user.id, email: user.email, displayName: user.displayName, role: user.role, gymAccessStatus: user.gymAccessStatus };
    res.json({ token: issueToken(safeUser), user: safeUser });
  } catch (error) {
    console.error('Gym staff login failed.', error);
    res.status(500).json({ error: 'Gym staff login failed. Please try again.' });
  }
});

export default router;
