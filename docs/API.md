# API Reference — Smart Gym

**Base URL:** `http://localhost:4000` | **Format:** JSON | **Auth:** `Authorization: Bearer <JWT>` on protected routes

Health: `GET /api/health` → `{"status":"ok","database":"smart_gym","gymMode":false}`

## FastAPI ML Service

The local ML service runs separately from Express at `http://127.0.0.1:8000`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Report enabled model availability, load state, version, and metrics |
| POST | `/predict/nutrition` | Optional diet-strategy classifier; the Diet Planner uses formula estimates instead |
| POST | `/predict/pose` | Estimate pose state, exercise, and form cues |
| POST | `/predict/fatigue-risk` | Estimate workload/deload risk |

Prescription analysis remains a consent-gated rule-based matcher in the application. No
medical-condition classifier or `/predict/prescription` route is included in this service.

## 1. Conventions
- Validation with zod; invalid input → `400` with error details.
- Errors: `{ "error": "message" }`.
- Status codes: `200/201` success, `400` validation, `401` unauthenticated, `403` forbidden, `404` not found, `409` conflict, `429` rate limited, `500` server.

## 2. Endpoints
### Auth (`routes/auth.js`)
| Method | Path | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Create account (age ≥ 16) | No |
| POST | `/api/auth/login` | Login, returns JWT (lockout after repeated failures) | No |
| GET | `/api/auth/verify` | Validate token | Yes |
| POST | `/api/auth/forgot` | Start password reset | No |
| POST | `/api/auth/reset` | Complete reset | No |

### Profile & Privacy (`routes/me.js`)
| Method | Path | Description |
|---|---|---|
| GET/PUT | `/api/me` | Read/update account |
| PUT | `/api/me/profile` | Update body metrics, goal, equipment |
| PUT | `/api/me/limitations` | Set joint limitations |
| POST | `/api/me/consents` | Record consent |
| POST | `/api/me/export` | Export all personal data as JSON |
| DELETE | `/api/me` | Permanently delete account |
| GET/PUT | `/api/me/reminders` | Reminder time and quiet hours |
| GET | `/api/me/notifications` | List notifications |
| POST | `/api/me/notifications/read` | Mark read |
| GET | `/api/me/progress` | Workouts, streaks, form scores |
| POST | `/api/me/body-metrics` | Add weight/body metric |

### Screening
`GET /api/screening`, `POST /api/screening` — PAR-Q+ answers.

### Library & Today (`routes/workouts.js`)
| Method | Path | Description |
|---|---|---|
| GET | `/api/exercises` | List/filter exercises |
| GET | `/api/exercises/:id` | Detail |
| GET | `/api/exercises/:id/alternatives` | Safer alternatives |
| GET | `/api/today` | Today's session |

### Workouts
| Method | Path | Description |
|---|---|---|
| POST | `/api/workouts` | Start session |
| POST | `/api/workouts/:id/sets` | Log a set |
| POST | `/api/workouts/:id/finish` | Finish session |
| POST | `/api/workouts/repeat-last` | Copy last session |

### Plans & FitWithAI
| Method | Path | Description |
|---|---|---|
| GET | `/api/plans/current` | Current 4-week plan |
| GET | `/api/plans/history` | Past plans |
| POST | `/api/plans/generate` | Generate plan (daily AI cap applies) |
| GET/POST | `/api/fitwithai` | Load/save assessment and split |

### Form Coach (`routes/live.js`)
| Method | Path | Description |
|---|---|---|
| GET | `/api/live/exercises` | Coach-supported exercises |
| GET | `/api/live/rules/:exercise` | Angle rules |
| GET/POST | `/api/live/sessions` | List/save numeric session |

### Prescriptions
| Method | Path | Description |
|---|---|---|
| GET | `/api/prescriptions` | List analyses |
| POST | `/api/prescriptions/analyze` | Multipart upload or pasted text (consent required) |

### Billing / Admin
`GET /api/billing`, `POST /api/billing/checkout`; admin routes (`routes/admin.js`) restricted to admins.

## 3. Examples
**Register**
```http
POST /api/auth/register
Content-Type: application/json

{ "name":"Abid","email":"abid@example.com","password":"StrongPass#1",
  "age":22,"gender":"male","height_cm":175,"weight_kg":70,
  "goal":"build_muscle","equipment":"home_basics" }
```
**Log a set**
```http
POST /api/workouts/12/sets
Authorization: Bearer <token>

{ "exercise_id":5,"reps":10,"weight":20 }
```
**Save a coach session (numbers only)**
```json
{ "exercise":"squat","mode":"live","avg_score":84,
  "reps":[{"rep":1,"score":88,"tip":"Go deeper"}] }
```
> Field names above are illustrative; confirm exact request shapes against the zod schemas in `src/routes`.

## 4. Rate Limiting & Quotas
`express-rate-limit` protects all routes (stricter on auth). AI text generation is capped per day via `ai_usage`.

## 5. Postman
Create an environment with `baseUrl` and `token`; add a login request whose test script stores the token.
