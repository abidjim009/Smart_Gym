import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { requireAuth, requireGymMode, requireGymRole } from '../middleware/auth.js';

const router = Router();
const adminOnly = requireGymRole('admin');
const staffOnly = requireGymRole('admin', 'trainer', 'maintenance', 'frontdesk');

router.use(requireGymMode, requireAuth);

async function audit(userId, action) {
  await pool.query('INSERT INTO audit (user_id, action) VALUES (?, ?)', [userId, action]);
}

function positiveInteger(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

router.get('/issues', staffOnly, async (req, res) => {
  const status = String(req.query.status || '').trim();
  const category = String(req.query.category || '').trim();
  const [issues] = await pool.query(
    `SELECT i.id, i.category, i.location, i.priority, i.title, i.description, i.status,
            i.created_at AS createdAt, i.updated_at AS updatedAt, i.resolution_note AS resolutionNote,
            r.display_name AS reporterName, r.email AS reporterEmail,
            a.display_name AS assigneeName
     FROM gym_issue_reports i
     JOIN users r ON r.id = i.reporter_id
     LEFT JOIN users a ON a.id = i.assigned_to
     WHERE (? = '' OR i.status = ?) AND (? = '' OR i.category = ?)
     ORDER BY FIELD(i.priority, 'urgent', 'high', 'normal', 'low'), i.created_at DESC LIMIT 300`,
    [status, status, category, category]
  );
  res.json({ issues });
});

router.post('/issues', requireGymRole('admin', 'trainer', 'member'), async (req, res) => {
  const category = String(req.body?.category || '').trim();
  const location = String(req.body?.location || '').trim();
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  const priority = String(req.body?.priority || 'normal').toLowerCase();
  if (!category || !location || !title || description.length < 10 || !['low', 'normal', 'high', 'urgent'].includes(priority)) {
    return res.status(400).json({ error: 'Category, location, title, description of at least 10 characters, and valid priority are required.' });
  }
  const [result] = await pool.query(
    'INSERT INTO gym_issue_reports (reporter_id, category, location, priority, title, description) VALUES (?, ?, ?, ?, ?, ?)',
    [req.user.id, category, location, priority, title, description]
  );
  await pool.query('INSERT INTO gym_issue_history (issue_id, actor_id, action, details) VALUES (?, ?, ?, ?)', [result.insertId, req.user.id, 'created', 'Issue report submitted']);
  await audit(req.user.id, `GYM_ISSUE_CREATED:${result.insertId}`);
  res.status(201).json({ issueId: result.insertId, status: 'open' });
});

router.patch('/issues/:id', staffOnly, async (req, res) => {
  const issueId = positiveInteger(req.params.id);
  const status = String(req.body?.status || '').toLowerCase();
  const priority = String(req.body?.priority || '').toLowerCase();
  const assignedTo = req.body?.assignedTo ? positiveInteger(req.body.assignedTo) : null;
  const resolutionNote = String(req.body?.resolutionNote || '').trim();
  const rejectionReason = String(req.body?.rejectionReason || '').trim();
  if (!issueId || !['open', 'in_progress', 'resolved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Valid issue ID and status are required.' });
  if (status === 'resolved' && !resolutionNote) return res.status(400).json({ error: 'A resolution note is required.' });
  if (status === 'rejected' && req.user.role !== 'admin') return res.status(403).json({ error: 'Only an admin can reject an issue.' });
  if (status === 'rejected' && !rejectionReason) return res.status(400).json({ error: 'A rejection reason is required.' });
  const [result] = await pool.query(
    `UPDATE gym_issue_reports SET status = ?, priority = COALESCE(NULLIF(?, ''), priority),
       assigned_to = COALESCE(?, assigned_to), resolution_note = ?, rejection_reason = ?,
       resolved_at = IF(? = 'resolved', NOW(), resolved_at) WHERE id = ?`,
    [status, priority, assignedTo, resolutionNote || null, rejectionReason || null, status, issueId]
  );
  if (!result.affectedRows) return res.status(404).json({ error: 'Issue not found.' });
  await pool.query('INSERT INTO gym_issue_history (issue_id, actor_id, action, details) VALUES (?, ?, ?, ?)', [issueId, req.user.id, status, resolutionNote || rejectionReason || 'Issue updated']);
  await audit(req.user.id, `GYM_ISSUE_UPDATED:${issueId}:${status}`);
  res.json({ ok: true, issueId, status });
});

router.get('/issues/:id/comments', staffOnly, async (req, res) => {
  const issueId = positiveInteger(req.params.id);
  const [comments] = await pool.query('SELECT c.id, c.comment, c.created_at AS createdAt, u.display_name AS authorName, u.role FROM gym_issue_comments c JOIN users u ON u.id = c.author_id WHERE c.issue_id = ? ORDER BY c.created_at', [issueId]);
  res.json({ comments });
});

router.post('/issues/:id/comments', staffOnly, async (req, res) => {
  const issueId = positiveInteger(req.params.id);
  const comment = String(req.body?.comment || '').trim();
  if (!issueId || !comment) return res.status(400).json({ error: 'Comment cannot be empty.' });
  const [result] = await pool.query('INSERT INTO gym_issue_comments (issue_id, author_id, comment) VALUES (?, ?, ?)', [issueId, req.user.id, comment]);
  await audit(req.user.id, `GYM_ISSUE_COMMENTED:${issueId}`);
  res.status(201).json({ commentId: result.insertId });
});

router.get('/fees', staffOnly, async (_req, res) => {
  const [dues] = await pool.query(
    `SELECT d.id, d.user_id AS userId, u.display_name AS displayName, u.email, d.due_month AS dueMonth,
            d.amount, d.paid_amount AS paidAmount, d.due_date AS dueDate, d.status
     FROM gym_fee_dues d JOIN users u ON u.id = d.user_id ORDER BY d.due_date DESC, u.display_name LIMIT 500`
  );
  const [[summary]] = await pool.query(`SELECT COUNT(*) AS dues, COALESCE(SUM(amount), 0) AS totalDue, COALESCE(SUM(paid_amount), 0) AS totalPaid, COALESCE(SUM(amount - paid_amount), 0) AS outstanding FROM gym_fee_dues`);
  res.json({ dues, summary });
});

router.post('/fees/generate', adminOnly, async (req, res) => {
  const month = String(req.body?.month || new Date().toISOString().slice(0, 7));
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: 'Month must use YYYY-MM format.' });
  const [memberships] = await pool.query(
    `SELECT m.id, m.user_id AS userId, p.price FROM gym_memberships m JOIN gym_membership_plans p ON p.id = m.plan_id
     WHERE m.status = 'active' AND DATE_FORMAT(m.starts_on, '%Y-%m') <= ? AND DATE_FORMAT(m.ends_on, '%Y-%m') >= ?`, [month, month]
  );
  let created = 0;
  for (const membership of memberships) {
    const [result] = await pool.query(`INSERT IGNORE INTO gym_fee_dues (user_id, membership_id, due_month, amount, due_date) VALUES (?, ?, STR_TO_DATE(?, '%Y-%m'), ?, LAST_DAY(STR_TO_DATE(?, '%Y-%m')) + INTERVAL 5 DAY)`, [membership.userId, membership.id, month, membership.price, month]);
    created += result.affectedRows;
  }
  await audit(req.user.id, `GYM_FEES_GENERATED:${month}:${created}`);
  res.json({ month, created });
});

router.patch('/fees/:id', adminOnly, async (req, res) => {
  const dueId = positiveInteger(req.params.id);
  const status = String(req.body?.status || '').toLowerCase();
  const reason = String(req.body?.reason || '').trim();
  if (!dueId || !['waived', 'unpaid'].includes(status) || !reason) return res.status(400).json({ error: 'Valid fee status and adjustment reason are required.' });
  const [result] = await pool.query('UPDATE gym_fee_dues SET status = ?, paid_amount = IF(? = "waived", amount, paid_amount) WHERE id = ?', [status, status, dueId]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Fee due not found.' });
  await pool.query('INSERT INTO gym_fee_adjustments (due_id, adjustment_type, reason, actor_id) VALUES (?, ?, ?, ?)', [dueId, status === 'waived' ? 'waive' : 'restore', reason, req.user.id]);
  await audit(req.user.id, `GYM_FEE_ADJUSTED:${dueId}:${status}`);
  res.json({ ok: true, dueId, status });
});

router.get('/fee-extensions', staffOnly, async (_req, res) => {
  const [requests] = await pool.query(`SELECT x.id, x.due_id AS dueId, x.reason, x.status, x.admin_comment AS adminComment, x.created_at AS createdAt, u.display_name AS memberName, u.email, d.due_month AS dueMonth, d.amount FROM gym_fee_extension_requests x JOIN users u ON u.id = x.user_id JOIN gym_fee_dues d ON d.id = x.due_id WHERE x.status = 'pending' ORDER BY x.created_at`);
  res.json({ requests });
});

router.patch('/fee-extensions/:id', adminOnly, async (req, res) => {
  const requestId = positiveInteger(req.params.id);
  const status = String(req.body?.status || '').toLowerCase();
  const comment = String(req.body?.comment || '').trim();
  if (!requestId || !['approved', 'rejected'].includes(status) || (status === 'rejected' && !comment)) return res.status(400).json({ error: 'Decision and rejection comment are required.' });
  const [[request]] = await pool.query('SELECT due_id AS dueId FROM gym_fee_extension_requests WHERE id = ? AND status = "pending"', [requestId]);
  if (!request) return res.status(404).json({ error: 'Pending extension request not found.' });
  await pool.query('UPDATE gym_fee_extension_requests SET status = ?, admin_comment = ?, decided_by = ?, decided_at = NOW() WHERE id = ?', [status, comment || null, req.user.id, requestId]);
  if (status === 'approved') await pool.query('UPDATE gym_fee_dues SET due_date = DATE_ADD(due_date, INTERVAL 5 DAY) WHERE id = ?', [request.dueId]);
  await audit(req.user.id, `GYM_FEE_EXTENSION_${status.toUpperCase()}:${requestId}`);
  res.json({ ok: true, requestId, status });
});

router.get('/overview', staffOnly, async (_req, res) => {
  const [[members]] = await pool.query("SELECT COUNT(*) AS count FROM users WHERE role = 'member'");
  const [[trainers]] = await pool.query("SELECT COUNT(*) AS count FROM users WHERE role = 'trainer'");
  const [[checkIns]] = await pool.query('SELECT COUNT(*) AS count FROM gym_attendance WHERE DATE(checked_in_at) = CURRENT_DATE()');
  const [[expiring]] = await pool.query(
    "SELECT COUNT(*) AS count FROM gym_memberships WHERE status = 'active' AND ends_on BETWEEN CURRENT_DATE() AND DATE_ADD(CURRENT_DATE(), INTERVAL 14 DAY)"
  );
  const [expiringMembers] = await pool.query(
    `SELECT m.id, m.user_id AS userId, u.display_name AS displayName, u.email, m.ends_on AS endsOn,
            p.name AS planName
     FROM gym_memberships m
     JOIN users u ON u.id = m.user_id
     JOIN gym_membership_plans p ON p.id = m.plan_id
     WHERE m.status = 'active' AND m.ends_on BETWEEN CURRENT_DATE() AND DATE_ADD(CURRENT_DATE(), INTERVAL 14 DAY)
     ORDER BY m.ends_on ASC LIMIT 10`
  );
  res.json({ counts: { members: members.count, trainers: trainers.count, checkInsToday: checkIns.count, expiringMemberships: expiring.count }, expiringMembers });
});

// Member self-service endpoints. These intentionally do not use staffOnly: a member
// may read and update only records that belong to their own account.
router.get('/member/summary', async (req, res) => {
  const [[membership]] = await pool.query(
    `SELECT m.id, m.status, m.starts_on AS startsOn, m.ends_on AS endsOn,
            p.name AS planName, p.price, p.billing_interval AS billingInterval
     FROM gym_memberships m JOIN gym_membership_plans p ON p.id = m.plan_id
     WHERE m.user_id = ? ORDER BY m.ends_on DESC, m.id DESC LIMIT 1`,
    [req.user.id]
  );
  const [[dueSummary]] = await pool.query(
    `SELECT COUNT(*) AS dues, COALESCE(SUM(amount - paid_amount), 0) AS outstanding,
            SUM(status = 'overdue') AS overdue
     FROM gym_fee_dues WHERE user_id = ?`, [req.user.id]
  );
  const [[attendance]] = await pool.query('SELECT COUNT(*) AS count FROM gym_attendance WHERE user_id = ? AND DATE(checked_in_at) = CURRENT_DATE()', [req.user.id]);
  const [[trainer]] = await pool.query(
    `SELECT t.display_name AS trainerName, t.email AS trainerEmail
     FROM gym_trainer_assignments a JOIN users t ON t.id = a.trainer_id
     WHERE a.member_id = ? AND a.active = 1 ORDER BY a.id DESC LIMIT 1`, [req.user.id]
  );
  res.json({ membership: membership || null, dueSummary, checkInsToday: attendance.count, trainer: trainer || null });
});

router.get('/member/issues', async (req, res) => {
  const [issues] = await pool.query(
    `SELECT i.id, i.category, i.location, i.priority, i.title, i.description, i.status,
            i.created_at AS createdAt, i.updated_at AS updatedAt, i.resolution_note AS resolutionNote,
            a.display_name AS assigneeName
     FROM gym_issue_reports i LEFT JOIN users a ON a.id = i.assigned_to
     WHERE i.reporter_id = ? ORDER BY i.created_at DESC LIMIT 100`, [req.user.id]
  );
  res.json({ issues });
});

router.get('/member/fees', async (req, res) => {
  const [dues] = await pool.query(
    `SELECT d.id, d.due_month AS dueMonth, d.amount, d.paid_amount AS paidAmount,
            d.due_date AS dueDate, d.status,
            (SELECT GROUP_CONCAT(CONCAT(DATE_FORMAT(paid.paid_at, '%Y-%m-%d'), ':', paid.amount, ':', paid.id) SEPARATOR '|')
             FROM gym_payments paid WHERE paid.user_id = d.user_id AND paid.status = 'paid') AS payments
     FROM gym_fee_dues d WHERE d.user_id = ? ORDER BY d.due_month DESC LIMIT 120`, [req.user.id]
  );
  res.json({ dues });
});

router.post('/member/fee-extensions', async (req, res) => {
  const dueId = positiveInteger(req.body?.dueId);
  const reason = String(req.body?.reason || '').trim();
  if (!dueId || reason.length < 10) return res.status(400).json({ error: 'Select a due and provide a reason of at least 10 characters.' });
  const [[due]] = await pool.query('SELECT id FROM gym_fee_dues WHERE id = ? AND user_id = ? AND status IN ("unpaid", "overdue")', [dueId, req.user.id]);
  if (!due) return res.status(404).json({ error: 'That fee due is not available for an extension request.' });
  const [[pending]] = await pool.query('SELECT id FROM gym_fee_extension_requests WHERE due_id = ? AND status = "pending"', [dueId]);
  if (pending) return res.status(409).json({ error: 'An extension request is already pending for this due.' });
  const [result] = await pool.query('INSERT INTO gym_fee_extension_requests (due_id, user_id, reason) VALUES (?, ?, ?)', [dueId, req.user.id, reason]);
  await pool.query('INSERT INTO audit (user_id, action) VALUES (?, ?)', [req.user.id, `GYM_FEE_EXTENSION_REQUESTED:${result.insertId}`]);
  res.status(201).json({ requestId: result.insertId, status: 'pending' });
});

router.get('/member/attendance', async (req, res) => {
  const [attendance] = await pool.query(
    `SELECT id, checked_in_at AS checkedInAt, checked_out_at AS checkedOutAt, notes
     FROM gym_attendance WHERE user_id = ? ORDER BY checked_in_at DESC LIMIT 60`, [req.user.id]
  );
  res.json({ attendance });
});

router.get('/members', staffOnly, async (req, res) => {
  const search = String(req.query.search || '').trim();
  const like = `%${search}%`;
  const [rows] = await pool.query(
    `SELECT u.id, u.email, u.username, u.display_name AS displayName, u.role, u.gym_access_status AS gymAccessStatus, u.created_at AS createdAt,
            m.status AS membershipStatus, m.ends_on AS membershipEndsOn, p.name AS membershipPlan
     FROM users u
     LEFT JOIN gym_memberships m ON m.id = (
       SELECT m2.id FROM gym_memberships m2 WHERE m2.user_id = u.id ORDER BY m2.ends_on DESC, m2.id DESC LIMIT 1
     )
     LEFT JOIN gym_membership_plans p ON p.id = m.plan_id
     WHERE (? = '' OR u.display_name LIKE ? OR u.email LIKE ? OR COALESCE(u.username, '') LIKE ?)
     ORDER BY u.created_at DESC LIMIT 200`,
    [search, like, like, like]
  );
  res.json({ members: rows });
});

router.post('/members', adminOnly, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const displayName = String(req.body?.displayName || '').trim();
  const password = String(req.body?.password || '');
  if (!/^\S+@\S+\.\S+$/.test(email) || !displayName || password.length < 6) {
    return res.status(400).json({ error: 'A valid email, display name, and password of at least 6 characters are required.' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [existing] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }
    const hash = await bcrypt.hash(password, 10);
    const [result] = await connection.query(
      `INSERT INTO users (email, password_hash, display_name, role, gym_access_status, email_verified)
       VALUES (?, ?, ?, 'member', 'pending', 1)`,
      [email, hash, displayName]
    );
    await connection.query('INSERT INTO profiles (user_id, onboarded) VALUES (?, 0)', [result.insertId]);
    await connection.query('INSERT INTO subscriptions (user_id, plan, status) VALUES (?, "free", "active")', [result.insertId]);
    await connection.commit();
    await audit(req.user.id, `GYM_MEMBER_CREATED:${result.insertId}`);
    res.status(201).json({ member: { id: result.insertId, email, displayName, role: 'member' } });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});

router.patch('/members/:id/role', adminOnly, async (req, res) => {
  const memberId = positiveInteger(req.params.id);
  const role = String(req.body?.role || 'member');
  if (!memberId || !['member', 'trainer', 'maintenance', 'frontdesk', 'admin'].includes(role)) return res.status(400).json({ error: 'Valid member ID and role are required.' });
  const [result] = await pool.query('UPDATE users SET role = ? WHERE id = ?', [role, memberId]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Member not found.' });
  await audit(req.user.id, `GYM_ROLE_CHANGED:${memberId}:${role}`);
  res.json({ ok: true, memberId, role });
});

router.patch('/members/:id/access', adminOnly, async (req, res) => {
  const memberId = positiveInteger(req.params.id);
  const status = String(req.body?.status || '').toLowerCase();
  if (!memberId || !['pending', 'approved', 'revoked'].includes(status)) return res.status(400).json({ error: 'Valid member ID and access status are required.' });
  const [result] = await pool.query('UPDATE users SET gym_access_status = ? WHERE id = ?', [status, memberId]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Member not found.' });
  await audit(req.user.id, `GYM_ACCESS_CHANGED:${memberId}:${status}`);
  res.json({ ok: true, memberId, gymAccessStatus: status });
});

router.get('/members/:id/history', staffOnly, async (req, res) => {
  const memberId = positiveInteger(req.params.id);
  if (!memberId) return res.status(400).json({ error: 'Valid member ID required.' });
  if (req.user.role === 'trainer') {
    const [[assignment]] = await pool.query('SELECT id FROM gym_trainer_assignments WHERE trainer_id = ? AND member_id = ? AND active = 1', [req.user.id, memberId]);
    if (!assignment) return res.status(403).json({ error: 'This member is not assigned to you.' });
  }
  const [workouts] = await pool.query('SELECT id, title, duration_min AS durationMin, completed_at AS completedAt, pain_reported AS painReported FROM workout_sessions WHERE user_id = ? ORDER BY completed_at DESC LIMIT 40', [memberId]);
  const [formSessions] = await pool.query('SELECT id, exercise_slug AS exerciseSlug, source_mode AS sourceMode, rep_count AS reps, score, confidence, created_at AS createdAt FROM live_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 40', [memberId]);
  res.json({ workouts, formSessions });
});

router.get('/membership-plans', staffOnly, async (_req, res) => {
  const [plans] = await pool.query('SELECT id, name, duration_days AS durationDays, price, billing_interval AS billingInterval, is_active AS isActive FROM gym_membership_plans ORDER BY duration_days');
  res.json({ plans });
});

router.post('/membership-plans', adminOnly, async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const durationDays = positiveInteger(req.body?.durationDays);
  const price = Number(req.body?.price || 0);
  if (!name || !durationDays || !Number.isFinite(price) || price < 0) return res.status(400).json({ error: 'Name, positive duration, and non-negative price are required.' });
  const [result] = await pool.query('INSERT INTO gym_membership_plans (name, duration_days, price, billing_interval) VALUES (?, ?, ?, ?)', [name, durationDays, price, String(req.body?.billingInterval || 'monthly')]);
  await audit(req.user.id, `GYM_PLAN_CREATED:${result.insertId}`);
  res.status(201).json({ plan: { id: result.insertId, name, durationDays, price } });
});

router.post('/memberships', adminOnly, async (req, res) => {
  const userId = positiveInteger(req.body?.userId);
  const planId = positiveInteger(req.body?.planId);
  const startsOn = String(req.body?.startsOn || new Date().toISOString().slice(0, 10));
  if (!userId || !planId || !/^\d{4}-\d{2}-\d{2}$/.test(startsOn)) return res.status(400).json({ error: 'Valid user, plan, and start date are required.' });
  const [[plan]] = await pool.query('SELECT duration_days AS durationDays FROM gym_membership_plans WHERE id = ? AND is_active = 1', [planId]);
  if (!plan) return res.status(404).json({ error: 'Membership plan not found.' });
  const [[user]] = await pool.query("SELECT id FROM users WHERE id = ? AND role = 'member'", [userId]);
  if (!user) return res.status(404).json({ error: 'Member not found.' });
  const [result] = await pool.query(
    `INSERT INTO gym_memberships (user_id, plan_id, status, starts_on, ends_on)
     VALUES (?, ?, 'active', ?, DATE_ADD(?, INTERVAL ? DAY))`,
    [userId, planId, startsOn, startsOn, plan.durationDays - 1]
  );
  await audit(req.user.id, `GYM_MEMBERSHIP_CREATED:${result.insertId}`);
  res.status(201).json({ membershipId: result.insertId });
});

router.post('/payments', adminOnly, async (req, res) => {
  const userId = positiveInteger(req.body?.userId);
  const amount = Number(req.body?.amount);
  if (!userId || !Number.isFinite(amount) || amount < 0) return res.status(400).json({ error: 'Valid member and payment amount are required.' });
  const [result] = await pool.query('INSERT INTO gym_payments (membership_id, user_id, amount, currency, status, provider_ref, notes) VALUES (?, ?, ?, ?, ?, ?, ?)', [req.body.membershipId || null, userId, amount, String(req.body.currency || 'USD').slice(0, 3).toUpperCase(), String(req.body.status || 'paid'), req.body.providerRef || null, req.body.notes || null]);
  await audit(req.user.id, `GYM_PAYMENT_RECORDED:${result.insertId}`);
  res.status(201).json({ paymentId: result.insertId });
});

router.get('/attendance', staffOnly, async (req, res) => {
  const date = String(req.query.date || new Date().toISOString().slice(0, 10));
  const [rows] = await pool.query(
    `SELECT a.id, a.user_id AS userId, u.display_name AS displayName, u.email,
            a.checked_in_at AS checkedInAt, a.checked_out_at AS checkedOutAt, a.notes
     FROM gym_attendance a JOIN users u ON u.id = a.user_id
     WHERE DATE(a.checked_in_at) = ? ORDER BY a.checked_in_at DESC`,
    [date]
  );
  res.json({ attendance: rows });
});

router.post('/attendance/check-in', staffOnly, async (req, res) => {
  const userId = positiveInteger(req.body?.userId);
  if (!userId) return res.status(400).json({ error: 'Valid member ID required.' });
  const [[member]] = await pool.query("SELECT id FROM users WHERE id = ? AND role = 'member'", [userId]);
  if (!member) return res.status(404).json({ error: 'Member not found.' });
  const [result] = await pool.query('INSERT INTO gym_attendance (user_id, recorded_by, notes) VALUES (?, ?, ?)', [userId, req.user.id, req.body.notes || null]);
  await audit(req.user.id, `GYM_CHECK_IN:${userId}`);
  res.status(201).json({ attendanceId: result.insertId });
});

router.post('/attendance/:id/check-out', staffOnly, async (req, res) => {
  const attendanceId = positiveInteger(req.params.id);
  if (!attendanceId) return res.status(400).json({ error: 'Valid attendance ID required.' });
  const [result] = await pool.query('UPDATE gym_attendance SET checked_out_at = COALESCE(checked_out_at, NOW()) WHERE id = ?', [attendanceId]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Attendance record not found.' });
  await audit(req.user.id, `GYM_CHECK_OUT:${attendanceId}`);
  res.json({ ok: true });
});

router.get('/trainers', staffOnly, async (req, res) => {
  const [trainers] = await pool.query("SELECT id, display_name AS displayName, email FROM users WHERE role = 'trainer' ORDER BY display_name");
  const trainerFilter = req.user.role === 'trainer' ? ' AND a.trainer_id = ?' : '';
  const [assignments] = await pool.query(
    `SELECT a.id, a.trainer_id AS trainerId, t.display_name AS trainerName, a.member_id AS memberId,
            m.display_name AS memberName, a.starts_on AS startsOn
     FROM gym_trainer_assignments a JOIN users t ON t.id = a.trainer_id JOIN users m ON m.id = a.member_id
     WHERE a.active = 1${trainerFilter} ORDER BY t.display_name, m.display_name`,
    req.user.role === 'trainer' ? [req.user.id] : []
  );
  res.json({ trainers, assignments });
});

router.post('/trainers/:id/assignments', adminOnly, async (req, res) => {
  const trainerId = positiveInteger(req.params.id);
  const memberId = positiveInteger(req.body?.memberId);
  if (!trainerId || !memberId) return res.status(400).json({ error: 'Valid trainer and member IDs are required.' });
  const [[trainer]] = await pool.query("SELECT id FROM users WHERE id = ? AND role = 'trainer'", [trainerId]);
  const [[member]] = await pool.query("SELECT id FROM users WHERE id = ? AND role = 'member'", [memberId]);
  if (!trainer || !member) return res.status(404).json({ error: 'Trainer or member not found.' });
  await pool.query('UPDATE gym_trainer_assignments SET active = 0, ends_on = CURRENT_DATE() WHERE trainer_id = ? AND member_id = ? AND active = 1', [trainerId, memberId]);
  const [result] = await pool.query('INSERT INTO gym_trainer_assignments (trainer_id, member_id, starts_on) VALUES (?, ?, CURRENT_DATE())', [trainerId, memberId]);
  await audit(req.user.id, `GYM_TRAINER_ASSIGNED:${trainerId}:${memberId}`);
  res.status(201).json({ assignmentId: result.insertId });
});

router.get('/equipment', staffOnly, async (_req, res) => {
  const [equipment] = await pool.query('SELECT id, name, category, serial_number AS serialNumber, status, location, purchased_on AS purchasedOn FROM gym_equipment ORDER BY name');
  res.json({ equipment });
});

router.post('/equipment', adminOnly, async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Equipment name is required.' });
  const [result] = await pool.query('INSERT INTO gym_equipment (name, category, serial_number, status, location, purchased_on) VALUES (?, ?, ?, ?, ?, ?)', [name, req.body.category || null, req.body.serialNumber || null, req.body.status || 'available', req.body.location || null, req.body.purchasedOn || null]);
  await audit(req.user.id, `GYM_EQUIPMENT_CREATED:${result.insertId}`);
  res.status(201).json({ equipmentId: result.insertId });
});

router.post('/equipment/:id/maintenance', staffOnly, async (req, res) => {
  const equipmentId = positiveInteger(req.params.id);
  if (!equipmentId) return res.status(400).json({ error: 'Valid equipment ID required.' });
  const [result] = await pool.query('INSERT INTO gym_equipment_maintenance (equipment_id, reported_by, maintenance_type, status, notes, scheduled_on) VALUES (?, ?, ?, ?, ?, ?)', [equipmentId, req.user.id, req.body.maintenanceType || 'inspection', req.body.status || 'open', req.body.notes || null, req.body.scheduledOn || null]);
  await pool.query('UPDATE gym_equipment SET status = ? WHERE id = ?', [req.body.status === 'completed' ? 'available' : 'maintenance', equipmentId]);
  await audit(req.user.id, `GYM_MAINTENANCE_RECORDED:${result.insertId}`);
  res.status(201).json({ maintenanceId: result.insertId });
});

router.get('/classes', staffOnly, async (_req, res) => {
  const [classes] = await pool.query('SELECT c.id, c.name, c.description, c.trainer_id AS trainerId, u.display_name AS trainerName, c.starts_at AS startsAt, c.ends_at AS endsAt, c.capacity, c.status FROM gym_classes c LEFT JOIN users u ON u.id = c.trainer_id WHERE c.starts_at >= DATE_SUB(NOW(), INTERVAL 1 DAY) ORDER BY c.starts_at LIMIT 100');
  res.json({ classes });
});

router.post('/classes', adminOnly, async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name || !req.body.startsAt || !req.body.endsAt) return res.status(400).json({ error: 'Class name, start time, and end time are required.' });
  const [result] = await pool.query('INSERT INTO gym_classes (name, description, trainer_id, starts_at, ends_at, capacity) VALUES (?, ?, ?, ?, ?, ?)', [name, req.body.description || null, req.body.trainerId || null, req.body.startsAt, req.body.endsAt, positiveInteger(req.body.capacity) || 20]);
  await audit(req.user.id, `GYM_CLASS_CREATED:${result.insertId}`);
  res.status(201).json({ classId: result.insertId });
});

export default router;
