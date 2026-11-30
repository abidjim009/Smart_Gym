# Architecture — Smart Gym

## 1. Overview
A three-tier web application: a vanilla-JS PWA, an Express REST API, and a MySQL/MariaDB database. Pose analysis runs entirely in the browser.

```text
┌──────────────────────────── Browser (PWA) ────────────────────────────┐
│ index.html + ES modules: app.js, landing.js, fitwithai.js, coach.js,   │
│ exercises.js, store.js (LocalStorage + REST client)                    │
│ MediaPipe Pose Landmarker (on-device) · Web Speech · Service Worker    │
└───────────────┬────────────────────────────────────────────────────────┘
                │ HTTPS/HTTP + JSON, Bearer JWT (numeric data only)
┌───────────────▼────────────────────────────────────────────────────────┐
│ Express API (Node 18+, ESM)                                            │
│ helmet · cors · express-rate-limit · zod · jsonwebtoken · multer       │
│ routes: auth, me, workouts, plans, live, prescriptions, fitwithai,     │
│ admin · jobs: reminders (node-cron)                                    │
└───────┬───────────────────────────────┬────────────────────────────────┘
        │ mysql2/promise                │ optional
┌───────▼───────────┐          ┌────────▼─────────────┐
│ MySQL / MariaDB   │          │ Anthropic Claude API │
│ smart_gym schema  │          │ (quota via ai_usage) │
└───────────────────┘          └──────────────────────┘
```

## 2. Layers
### Frontend
- Single-page shell with tab navigation; no framework.
- `store.js` is the only module that talks to storage/API: LocalStorage for guest mode, REST for logged-in users.
- `coach.js` owns camera, MediaPipe, angle-based rep state machines, and tips.
- `exercises.js` holds the exercise library and JSON form rules.

### Backend
| File | Responsibility |
|---|---|
| `src/server.js` | App setup, security middleware, static hosting, cron boot, health route |
| `src/db.js` | Connection pool, JSON parse helper |
| `src/middleware/auth.js` | Verifies `Authorization: Bearer <JWT>` |
| `src/routes/*.js` | Feature routers (see API.md) |
| `src/jobs/reminders.js` | Daily movement reminder via node-cron |

### Data
See DATABASE.md. Foreign keys with `ON DELETE CASCADE` ensure account deletion removes user rows.

## 3. Key Data Flows
**Register/Login:** client → `/api/auth/*` → zod validate → bcrypt → JWT → stored client-side.

**Log a set:** Today UI → `POST /api/workouts/:id/sets` → `set_logs` → rest timer starts client-side.

**Form Coach:** camera/video → MediaPipe in browser → rep count + score → `POST /api/live/sessions` (numbers only) → `live_sessions`, `live_reps`. A scan can return reps/score to the Today logger.

**Prescription:** consent → upload to `uploads/prescriptions/` (multer) → text/joint detection → matched exercises → add to Today.

**Plan:** profile + limitations + equipment → plan generator → `monthly_plans`; optional AI text capped by `ai_usage`.

## 4. Modes
- **Guest/offline:** LocalStorage only.
- **Account:** REST + MySQL.
- **GYM_MODE:** reserved flag for future organization features (`false`).

## 5. Cross-Cutting Concerns
| Concern | Approach |
|---|---|
| Security | JWT, bcrypt, helmet, CORS, rate limiting, zod, parameterized SQL |
| Privacy | No video leaves device; consent records; export & delete |
| Safety | Injury-aware filtering; reduced depth angles |
| Offline | Service worker shell cache |
| Observability | `audit` table, console logs, `/api/health` |

## 6. Deployment View
Local: XAMPP (MySQL) + `npm start` on port 4000, serving both API and static frontend. For production: reverse proxy with HTTPS, managed MySQL, secrets in environment variables, process manager (PM2/systemd).

## 7. Design Decisions
| Decision | Reason |
|---|---|
| Vanilla JS, no framework | Small footprint, simple learning curve |
| On-device pose estimation | Privacy and zero server cost |
| Express serves frontend | One process for local development |
| JSON state for FitWithAI | Flexible multi-step assessment storage |
