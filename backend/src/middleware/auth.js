import jwt from 'jsonwebtoken';
import { pool } from '../db.js';

// Authentication middleware.
export function requireAuth(req, res, next) {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required.' });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    next();
  };
}

export function requireGymMode(req, res, next) {
  if (process.env.GYM_MODE !== 'true') {
    return res.status(404).json({ error: 'Gym mode is switched off in Individual Edition.' });
  }
  next();
}

export function requireGymRole(...roles) {
  return async (req, res, next) => {
    try {
      const [[user]] = await pool.query('SELECT role, gym_access_status AS gymAccessStatus FROM users WHERE id = ?', [req.user.id]);
      if (!user || !roles.includes(user.role)) return res.status(403).json({ error: 'Gym management access required.' });
      if (user.role !== 'admin' && user.gymAccessStatus !== 'approved') return res.status(403).json({ error: 'Gym account authorization is required.' });
      req.user.role = user.role;
      next();
    } catch (error) {
      next(error);
    }
  };
}
