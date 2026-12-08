-- Additive Smart Gym management migration.
-- Existing athlete tables and routes remain unchanged.
USE smart_gym;

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'member';

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS gym_access_status VARCHAR(20) NOT NULL DEFAULT 'approved';

CREATE TABLE IF NOT EXISTS gym_membership_plans (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  duration_days INT UNSIGNED NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  billing_interval VARCHAR(20) NOT NULL DEFAULT 'monthly',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_gym_plan_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_memberships (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  plan_id INT UNSIGNED NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  starts_on DATE NOT NULL,
  ends_on DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gym_memberships_user (user_id, status, ends_on),
  KEY idx_gym_memberships_expiry (status, ends_on),
  CONSTRAINT fk_gym_membership_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_membership_plan FOREIGN KEY (plan_id) REFERENCES gym_membership_plans(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  membership_id BIGINT UNSIGNED NULL,
  user_id INT UNSIGNED NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  status VARCHAR(20) NOT NULL DEFAULT 'paid',
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  provider_ref VARCHAR(255) NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gym_payments_user (user_id, paid_at),
  CONSTRAINT fk_gym_payment_membership FOREIGN KEY (membership_id) REFERENCES gym_memberships(id) ON DELETE SET NULL,
  CONSTRAINT fk_gym_payment_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_attendance (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  checked_in_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  checked_out_at DATETIME NULL,
  recorded_by INT UNSIGNED NULL,
  notes VARCHAR(500) NULL,
  PRIMARY KEY (id),
  KEY idx_gym_attendance_user (user_id, checked_in_at),
  KEY idx_gym_attendance_day (checked_in_at),
  CONSTRAINT fk_gym_attendance_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_attendance_recorder FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_trainer_assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  trainer_id INT UNSIGNED NOT NULL,
  member_id INT UNSIGNED NOT NULL,
  starts_on DATE NOT NULL,
  ends_on DATE NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_gym_trainer_member (trainer_id, member_id, active),
  KEY idx_gym_assignments_trainer (trainer_id, active),
  KEY idx_gym_assignments_member (member_id, active),
  CONSTRAINT fk_gym_assignment_trainer FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_assignment_member FOREIGN KEY (member_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_equipment (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NULL,
  serial_number VARCHAR(100) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'available',
  location VARCHAR(120) NULL,
  purchased_on DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_gym_equipment_serial (serial_number)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_equipment_maintenance (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  equipment_id INT UNSIGNED NOT NULL,
  reported_by INT UNSIGNED NULL,
  maintenance_type VARCHAR(50) NOT NULL DEFAULT 'inspection',
  status VARCHAR(30) NOT NULL DEFAULT 'open',
  notes TEXT NULL,
  scheduled_on DATE NULL,
  completed_on DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gym_maintenance_equipment (equipment_id, status),
  CONSTRAINT fk_gym_maintenance_equipment FOREIGN KEY (equipment_id) REFERENCES gym_equipment(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_maintenance_reporter FOREIGN KEY (reported_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_classes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  trainer_id INT UNSIGNED NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  capacity INT UNSIGNED NOT NULL DEFAULT 20,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gym_classes_schedule (starts_at, status),
  CONSTRAINT fk_gym_class_trainer FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_issue_reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reporter_id INT UNSIGNED NOT NULL,
  category VARCHAR(80) NOT NULL,
  location VARCHAR(120) NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'normal',
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'open',
  assigned_to INT UNSIGNED NULL,
  resolution_note TEXT NULL,
  rejection_reason TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_gym_issues_status (status, priority, created_at),
  KEY idx_gym_issues_reporter (reporter_id),
  CONSTRAINT fk_gym_issue_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_issue_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_issue_comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  issue_id BIGINT UNSIGNED NOT NULL,
  author_id INT UNSIGNED NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gym_issue_comments (issue_id, created_at),
  CONSTRAINT fk_gym_issue_comment_issue FOREIGN KEY (issue_id) REFERENCES gym_issue_reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_issue_comment_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_issue_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  issue_id BIGINT UNSIGNED NOT NULL,
  actor_id INT UNSIGNED NULL,
  action VARCHAR(60) NOT NULL,
  details VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gym_issue_history (issue_id, created_at),
  CONSTRAINT fk_gym_issue_history_issue FOREIGN KEY (issue_id) REFERENCES gym_issue_reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_issue_history_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_fee_dues (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  membership_id BIGINT UNSIGNED NULL,
  due_month DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  paid_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  due_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'unpaid',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_gym_fee_due_month (user_id, due_month),
  KEY idx_gym_fee_dues_status (status, due_date),
  CONSTRAINT fk_gym_fee_due_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_fee_due_membership FOREIGN KEY (membership_id) REFERENCES gym_memberships(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_fee_extension_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  due_id BIGINT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  admin_comment TEXT NULL,
  decided_by INT UNSIGNED NULL,
  decided_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gym_fee_extensions_status (status, created_at),
  CONSTRAINT fk_gym_fee_extension_due FOREIGN KEY (due_id) REFERENCES gym_fee_dues(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_fee_extension_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gym_fee_extension_admin FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_fee_adjustments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  due_id BIGINT UNSIGNED NULL,
  payment_id BIGINT UNSIGNED NULL,
  adjustment_type VARCHAR(20) NOT NULL,
  amount DECIMAL(10,2) NULL,
  reason TEXT NOT NULL,
  actor_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_gym_fee_adjustment_due FOREIGN KEY (due_id) REFERENCES gym_fee_dues(id) ON DELETE SET NULL,
  CONSTRAINT fk_gym_fee_adjustment_payment FOREIGN KEY (payment_id) REFERENCES gym_payments(id) ON DELETE SET NULL,
  CONSTRAINT fk_gym_fee_adjustment_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT IGNORE INTO gym_membership_plans (name, duration_days, price, billing_interval)
VALUES ('Monthly', 30, 0, 'monthly'), ('Annual', 365, 0, 'annual');

-- Local demo staff profile for testing the portal. Change or remove this account before deployment.
INSERT IGNORE INTO users (email, username, password_hash, display_name, role, email_verified)
VALUES ('demo-admin@smartgym.local', 'gym_demo_admin', '$2b$10$U5TroEMeGFumPahrvQvKmeDNUyVUgOaVF.vhJLHBYOebTqOThabI6', 'Demo Gym Admin', 'admin', 1);

UPDATE users SET gym_access_status = 'approved' WHERE email = 'demo-admin@smartgym.local';

-- Named local demo accounts for the three application roles.
INSERT IGNORE INTO users (email, username, password_hash, display_name, role, email_verified)
VALUES
  ('admin@smartgym.local', 'gym_admin', '$2b$10$enSdlKvC1ThC6bWxenqVTeKYPM1966fbcNKaeSzKsV.dfbSG0lzgu', 'Smart Gym Admin', 'admin', 1),
  ('trainer@smartgym.local', 'gym_trainer', '$2b$10$yn7McRvf.digK9jNbSszhel1qTkZ7RzwSwScHWhGx3pKG2GsWUXdC', 'Smart Gym Trainer', 'trainer', 1),
  ('user@smartgym.local', 'gym_user', '$2b$10$qUptTio5Qyfphv3E9.TEzO0qFRu.Ocbn109lv.5OSZ2ChuQrKVHoe', 'Smart Gym User', 'member', 1);

UPDATE users SET gym_access_status = 'approved'
WHERE email IN ('admin@smartgym.local', 'trainer@smartgym.local', 'user@smartgym.local');

INSERT IGNORE INTO profiles (user_id, onboarded)
SELECT id, 1 FROM users WHERE email = 'demo-admin@smartgym.local';

INSERT IGNORE INTO subscriptions (user_id, plan, status)
SELECT id, 'gym-demo', 'active' FROM users WHERE email = 'demo-admin@smartgym.local';

INSERT IGNORE INTO profiles (user_id, onboarded)
SELECT id, 1 FROM users WHERE email IN ('admin@smartgym.local', 'trainer@smartgym.local', 'user@smartgym.local');

INSERT IGNORE INTO subscriptions (user_id, plan, status)
SELECT id, 'gym-demo', 'active' FROM users
WHERE email IN ('admin@smartgym.local', 'trainer@smartgym.local', 'user@smartgym.local');

-- Member portal demo data. These records are idempotent and keep the user demo
-- useful for reviewing membership, payments, attendance, trainer and issue flows.
INSERT INTO gym_membership_plans (name, duration_days, price, billing_interval)
SELECT 'Demo Monthly', 30, 45.00, 'monthly'
WHERE NOT EXISTS (SELECT 1 FROM gym_membership_plans WHERE name = 'Demo Monthly');

UPDATE profiles p JOIN users u ON u.id = p.user_id
SET p.gender = 'male', p.height_cm = 175, p.weight_kg = 70, p.goal = 'build_strength',
    p.experience = 'some', p.equipment = 'full_gym', p.days_per_week = 4,
    p.minutes_per_session = 40, p.training_days = '[1,3,5,6]', p.onboarded = 1
WHERE u.email = 'user@smartgym.local';

INSERT INTO gym_memberships (user_id, plan_id, status, starts_on, ends_on)
SELECT u.id, p.id, 'active', CURRENT_DATE(), DATE_ADD(CURRENT_DATE(), INTERVAL 29 DAY)
FROM users u JOIN gym_membership_plans p ON p.name = 'Demo Monthly'
WHERE u.email = 'user@smartgym.local'
  AND NOT EXISTS (SELECT 1 FROM gym_memberships m WHERE m.user_id = u.id AND m.plan_id = p.id AND m.status = 'active');

INSERT IGNORE INTO gym_fee_dues (user_id, membership_id, due_month, amount, paid_amount, due_date, status)
SELECT u.id, m.id, DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), p.price, p.price,
       DATE_ADD(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 4 DAY), 'paid'
FROM users u JOIN gym_memberships m ON m.user_id = u.id AND m.status = 'active'
JOIN gym_membership_plans p ON p.id = m.plan_id
WHERE u.email = 'user@smartgym.local';

INSERT IGNORE INTO gym_fee_dues (user_id, membership_id, due_month, amount, paid_amount, due_date, status)
SELECT u.id, m.id, DATE_ADD(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH), p.price, 0,
       DATE_ADD(DATE_ADD(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH), INTERVAL 4 DAY), 'unpaid'
FROM users u JOIN gym_memberships m ON m.user_id = u.id AND m.status = 'active'
JOIN gym_membership_plans p ON p.id = m.plan_id
WHERE u.email = 'user@smartgym.local';

INSERT INTO gym_payments (membership_id, user_id, amount, currency, status, provider_ref, notes)
SELECT m.id, u.id, 45.00, 'USD', 'paid', 'DEMO-RECEIPT-0001', 'Demo member payment'
FROM users u JOIN gym_memberships m ON m.user_id = u.id AND m.status = 'active'
WHERE u.email = 'user@smartgym.local'
  AND NOT EXISTS (SELECT 1 FROM gym_payments x WHERE x.provider_ref = 'DEMO-RECEIPT-0001');

INSERT INTO gym_trainer_assignments (trainer_id, member_id, starts_on)
SELECT t.id, m.id, CURRENT_DATE()
FROM users t JOIN users m ON m.email = 'user@smartgym.local'
WHERE t.email = 'trainer@smartgym.local'
  AND NOT EXISTS (SELECT 1 FROM gym_trainer_assignments a WHERE a.trainer_id = t.id AND a.member_id = m.id AND a.active = 1);

INSERT INTO gym_attendance (user_id, recorded_by, checked_in_at, checked_out_at, notes)
SELECT m.id, t.id, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 52 MINUTE, 'Demo member strength session'
FROM users m JOIN users t ON t.email = 'trainer@smartgym.local'
WHERE m.email = 'user@smartgym.local'
  AND NOT EXISTS (SELECT 1 FROM gym_attendance a WHERE a.user_id = m.id AND DATE(a.checked_in_at) = DATE_SUB(CURRENT_DATE(), INTERVAL 2 DAY));

INSERT INTO gym_issue_reports (reporter_id, category, location, priority, title, description)
SELECT u.id, 'Equipment', 'Functional training area', 'normal', 'Demo cable station needs a wipe-down', 'The cable station in the functional training area needs a cleaning check before the next session.'
FROM users u
WHERE u.email = 'user@smartgym.local'
  AND NOT EXISTS (SELECT 1 FROM gym_issue_reports i WHERE i.reporter_id = u.id AND i.title = 'Demo cable station needs a wipe-down');
