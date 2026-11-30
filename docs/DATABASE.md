# Database — Smart Gym (`smart_gym`)

**Engine:** MySQL / MariaDB (XAMPP + phpMyAdmin) via `mysql2/promise`
**Source of truth:** `backend/database/smart_gym.sql`

> Table names come from the project README. Column lists marked *(verify)* are proposed and must be checked against `smart_gym.sql` before publishing.

## 1. Table Groups
| Group | Tables |
|---|---|
| Core & Safety | `users`, `profiles`, `health_screenings`, `limitations`, `consents`, `data_requests`, `prescriptions` |
| Training & Library | `exercises`, `exercise_alternatives`, `monthly_plans`, `workout_sessions`, `set_logs`, `fitwithai_profiles` |
| Form Coach (numeric only) | `exercise_rules`, `live_sessions`, `live_reps` |
| Engagement & Billing | `body_metrics`, `reminder_settings`, `push_tokens`, `notifications`, `subscriptions`, `ai_usage`, `audit` |
| Future (reserved) | `organizations` (empty while `GYM_MODE=false`) |

## 2. Known Definitions (from README)
```sql
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS gender ENUM('male','female') DEFAULT 'male' AFTER user_id,
  ADD COLUMN IF NOT EXISTS height_cm DECIMAL(5,1) DEFAULT 175.0 AFTER gender,
  ADD COLUMN IF NOT EXISTS weight_kg DECIMAL(5,1) DEFAULT 70.0 AFTER height_cm;

CREATE TABLE IF NOT EXISTS fitwithai_profiles (
  user_id INT PRIMARY KEY,
  state_json JSON NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```
`notifications` has an `is_read` column.

## 3. Relationships
```text
users 1─1 profiles
users 1─N health_screenings, limitations, consents, data_requests, prescriptions
users 1─N monthly_plans, workout_sessions, body_metrics, live_sessions, notifications
users 1─1 fitwithai_profiles, reminder_settings
workout_sessions 1─N set_logs ── N─1 exercises
exercises 1─N exercise_alternatives
exercises 1─N exercise_rules
live_sessions 1─N live_reps
users 1─N subscriptions, ai_usage, push_tokens, audit
organizations (reserved)
```
Child rows of `users` use `ON DELETE CASCADE` so account deletion removes all personal data.

## 4. Suggested Columns (verify)
| Table | Key columns |
|---|---|
| `users` | id, name, email (unique), password_hash, failed_logins, locked_until, created_at |
| `profiles` | user_id, gender, height_cm, weight_kg, age, goal, equipment |
| `limitations` | user_id, joint (`knee`,`lower_back`,`shoulder`,`wrist`) |
| `consents` | user_id, type, granted, created_at |
| `exercises` | id, name, equipment, muscle, video_url, steps, joint_warnings |
| `monthly_plans` | id, user_id, plan_json, created_at |
| `workout_sessions` | id, user_id, started_at, finished_at |
| `set_logs` | id, session_id, exercise_id, reps, weight, hold_seconds, form_score |
| `live_sessions` | id, user_id, exercise, mode, avg_score, created_at |
| `live_reps` | id, live_session_id, rep_no, score, tip |
| `ai_usage` | user_id, day, count |

## 5. Conventions
- `snake_case` names, `id INT AUTO_INCREMENT` primary keys.
- Always use parameterized queries (`?` placeholders).
- JSON columns are parsed with the helper in `src/db.js`.
- Store only **numeric** coach data; never video or frames.
- Passwords: bcrypt hash only.

## 6. Import & Migration
1. Start MySQL in XAMPP.
2. phpMyAdmin → Import → `backend/database/smart_gym.sql`.
3. For older versions run the `ALTER`/`CREATE` snippet in section 2.
4. Keep future changes as dated migration scripts (e.g. `database/migrations/2026-12-01_add_x.sql`).

## 7. Backup & Retention
- Export via phpMyAdmin or `mysqldump smart_gym > backup.sql`.
- Prescription files live in `backend/uploads/prescriptions/` (gitignored); back up with the database.
- Honor `data_requests` (export/delete).

## 8. Useful Queries
```sql
-- Weekly completed workouts per user
SELECT user_id, COUNT(*) AS done
FROM workout_sessions
WHERE finished_at >= NOW() - INTERVAL 7 DAY
GROUP BY user_id;

-- Average form score
SELECT user_id, ROUND(AVG(avg_score),1) AS avg_form
FROM live_sessions GROUP BY user_id;
```
