# Project Implementation — Smart Gym

## 1. Implementation Summary
| Module | Frontend | Backend | Status |
|---|---|---|---|
| Landing, registration, login | `landing.js` | `routes/auth.js` | Implemented |
| Profile, limitations, consents, export/delete | `app.js` | `routes/me.js` | Implemented |
| Today dashboard & set logger | `app.js` | `routes/workouts.js` | Implemented |
| FitWithAI planner & GO! player | `fitwithai.js` | `routes/fitwithai.js` | Implemented |
| Form Coach (live + upload) | `coach.js` | `routes/live.js` | Implemented |
| Prescription analyzer | `app.js` | `routes/prescriptions.js` | Implemented |
| 4-week plan | `app.js` | `routes/plans.js` | Implemented |
| Library | `exercises.js`, `app.js` | `routes/workouts.js` | Implemented |
| Reminders | `app.js` | `jobs/reminders.js` | Implemented |
| Admin/billing | — | `routes/admin.js` | Basic / placeholder |

(Adjust the Status column to match your actual progress.)

## 2. Key Implementation Details
### Authentication
bcrypt-hashed passwords, JWT bearer tokens, lockout after repeated failed logins, forgot/reset flow, zod validation.

### BMI and Daily Calories
Computed live in the registration form: BMI = weight(kg) / height(m)². Daily energy estimate uses gender, age, height, weight (e.g. Mifflin-St Jeor). Confirm the formula used in code and document it here.

### Set Logger
Four blocks: Sets Done counter, Reps/Hold toggle, Manual/Scan input, `+ Log Set` / `📷 Scan`. Logging posts to `/api/workouts/:id/sets` and starts a rest timer (`-15s`, `+15s`, `Skip`). Scan opens Form Coach and returns reps and score.

### Form Coach
1. MediaPipe Pose Landmarker (Lite) loaded in browser.
2. Setup check: framing, lighting, single person.
3. Joint angles computed from landmarks; a state machine (e.g. up → down → up) counts reps.
4. Rules from `exercises.js` / `exercise_rules` generate tips; Web Speech speaks them.
5. Upload mode processes MP4/WebM/MOV frame by frame at 1.0x or 0.75x.
6. Only numbers are posted to `/api/live/sessions`.
7. Flagged joints reduce target depth angles.

### Plan Generator
Builds a 4-week routine from goal, equipment and limitations; inserts rest days; Week 4 is a deload; discomfort reports reduce load; high-load exercises for flagged joints are excluded.

### Prescription Analyzer
Consent gate → multer upload (image/PDF/TXT) or pasted text → keyword detection for `knee`, `lower_back`, `shoulder`, `wrist` → match safe exercises with YouTube embeds and steps → add to Today.

### Guest Mode
`store.js` keeps data in LocalStorage when no token exists and syncs through REST after login.

### Reminders
`jobs/reminders.js` runs under node-cron and respects reminder times and quiet hours.

### Optional AI Text
Anthropic SDK is used only when `ANTHROPIC_API_KEY` is set; calls are capped per day using `ai_usage`.

## 3. Folder Structure
See the tree in the root README. Uploads are stored at `backend/uploads/prescriptions/` and are gitignored.

## 4. Coding Standards
ES modules, async/await, zod validation, parameterized SQL, ownership checks on every query (see AGENTS.md).

## 5. Known Gaps / Notes
- `requirements.txt` lists `multer@^1.4.5-lts.1` but `package.json` uses `^2.5.0`; align them.
- Sample `JWT_SECRET` in the README is for development only.
- Billing endpoints are placeholders until a payment provider is chosen.
