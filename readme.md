# Smart Gym

Smart Gym is a full-stack workout and form-coaching web application for individual athletes. It combines adaptive workout planning, set tracking, an exercise library, prescription analysis, and on-device pose detection.

The project includes a browser-based frontend, an Express API, and a MySQL/MariaDB database. Workout video is analyzed in the user's browser and is not uploaded to the server.

**Live frontend:** https://abidjim009.github.io/Smart_Gym/

> [!IMPORTANT]
> The live GitHub Pages URL serves the frontend only. Account, workout, and database features require the local Express and MySQL servers described below.
> The chatbot uses Gemini when `GEMINI_API_KEY` is configured in `backend/.env` (or Claude with `ANTHROPIC_API_KEY`). Without a provider key, it falls back to local rule-based guidance.

> [!WARNING]
> Smart Gym provides general fitness guidance and tracking information. It is not medical software and does not diagnose or treat injuries or medical conditions. Consult a qualified professional before beginning an exercise program.

## Features

- Athlete registration with a unique username and JWT login using either username or email
- Body metrics, BMI, goals, equipment preferences, and protected-joint information
- Four-week workout plans and daily readiness-based workout logging
- Exercise search and equipment filtering
- Set, repetition, hold, rest, and workout history tracking
- Progress dashboard with seven-day saved-workout activity, up to eight recent dated form scores, workout streaks, and session history
- FitWithAI split planning
- Shared athlete/guest Diet Planner with estimated calorie, protein, carbohydrate, and hydration targets
- Goal, training-load, diet-preference, allergy, and meal-frequency personalization
- Flexible meal outlines, daily adherence tracking, account or device-local saving, JSON export, and printing
- Fatigue, overtraining, and injury-risk forecasting with FastAPI serialized-model predictions and an offline heuristic fallback
- Live and uploaded-video form coaching with MediaPipe Pose
- Consent-gated prescription and physio-note analysis with rule-based exercise-library matching; TXT files and text-based PDFs are read automatically in the browser, while scanned PDFs and images require pasted text
- Local guest/offline mode using browser `localStorage`
- Progress, reminder, consent, data export, and account deletion controls
- Athlete profile photo upload and display across the profile and app header
- PWA manifest and service worker support

## Gym Management Mode

Smart Gym can run in individual-athlete mode or gym-management mode using the existing
`GYM_MODE` feature flag:

```env
GYM_MODE=false   # individual athlete mode (default)
GYM_MODE=true    # enables the staff management portal and /api/gym endpoints
GYM_REGISTRATION_CODE=replace_with_a_private_gym_invite_code
```

Gym management is additive. Existing athlete endpoints such as `/api/auth`, `/api/me`, and
`/api/workouts` remain in place. The management API uses the isolated `/api/gym/...` namespace,
and the startup migration in [`backend/database/migrations/add_gym_management.sql`](backend/database/migrations/add_gym_management.sql)
adds the role, membership, payment, attendance, trainer, equipment, maintenance, and class
schedule tables without removing existing data.

To promote a test account after enabling gym mode:

```sql
UPDATE smart_gym.users SET role = 'admin' WHERE email = 'admin@example.com';
-- Use role = 'trainer' for trainer access.
```

Gym staff use the separate staff access page at `http://localhost:4000/gym-auth.html`. After
staff sign-in or invite-code registration, admins and trainers land directly on the gym portal at
`http://localhost:4000/admin.html`. Admins can manage roles, members,
plans, payments, attendance, trainer assignments, equipment, maintenance, and classes. Trainers
can view the portal, attendance, assignments, and the workout/form history of assigned members.
All management mutations are written to the existing `audit` table.

The migration creates three local demo profiles for portal review:

| Role | Login | Password | Access |
| --- | --- | --- | --- |
| Admin | `admin@smartgym.local` | `SmartGymAdmin123!` | Full gym portal control |
| Trainer | `trainer@smartgym.local` | `SmartGymTrainer123!` | Assigned-member coaching and operations |
| User/member | `user@smartgym.local` | `SmartGymUser123!` | Existing athlete application |

Use the **Admin demo login** or **Trainer demo login** buttons on `frontend/gym-auth.html` to
open the portal. The user/member account is intentionally excluded from staff login and stays in
the athlete experience. The older `demo-admin@smartgym.local` account is retained for migration
compatibility. Change or remove all demo accounts before deploying outside local development.

New trainer registrations and gym-created member accounts start as `pending`. An admin must open
the Members tab and change their Access status to `approved` before they can sign in. Admin accounts
always require their own password and are the only role allowed to approve or revoke access and
change roles.

The Gym Portal now includes the SRS operations areas: overview metrics, issue reports with priority
and status workflow, member and staff role management, admin approval, monthly fee dues and fee
adjustments, extension-request review, attendance, trainer assignments, equipment maintenance, and
class scheduling. The SRS-backed tables are added by the same additive migration in
[`backend/database/migrations/add_gym_management.sql`](backend/database/migrations/add_gym_management.sql).

## Recent Updates

- **December 8, 2026:** Fixed session refresh and rep tracking, improved adaptive rep counting, added athlete profile photos, and expanded coach option handling and interactions
- **December 7, 2026:** Added authentication security tests and QA documentation, improved login lockout behavior, added GitHub Pages local-account registration/sign-in fallback, and published the user manual
- **December 5, 2026:** Fixed startup navigation, expanded Diet Planner information, and added AI coach updates
- Added unique usernames at registration and username-or-email login; existing databases have a one-time migration
- Refreshed the landing and authentication experience with staggered landing animations, animated auth panels, the system logo, responsive layouts, and reduced-motion support
- Redesigned Progress with saved-data weekly workout and form-score charts, activity summaries, and recent workout history; charts show clear empty states, and Diet Planner now follows Athlete & Safety in the app navigation
- Updated the landing page with the warm ivory, ink, and dusty-teal visual system, a more visible auto-cycling hero, and a responsive six-photo training gallery arranged in two rows on desktop
- Added a responsive Diet Planner using transparent energy estimates, dietary preferences, exclusions, and flexible meal outlines
- Added meal-plan adherence tracking, saving, JSON export, printing, and local/offline plan support
- Added FastAPI ML inference for pose/form analysis and fatigue/injury prediction; nutrition targets use disclosed formula estimates
- Added live MediaPipe pose coaching with form scoring, exercise detection, symmetry checks, and repetition cues
- Added fatigue and recovery forecasting with MySQL workout history and ML model predictions
- Added consent-gated prescription/physio-note analysis using rule-based exercise matching and recognized limitation filters; selectable PDF text is extracted in the browser, while OCR for scanned PDFs and images is not supported
- Improved JWT authentication, protected API routes, reminders, consent controls, data export, and account deletion
- Added PWA support for installable and offline-friendly frontend behavior
- Updated GitHub Pages deployment to publish the static frontend from `frontend/`
- Added deterministic local fallbacks when the FastAPI ML service or some backend services are unavailable

## Documentation

- [User Manual](docs/USER_MANUAL.md) — sign-in, onboarding, workouts, Form Coach, nutrition, progress, and privacy workflows
- [Setup Guide](docs/SETUP.md) — local installation and environment configuration
- [Testing and QA](docs/TESTING.md) — smoke tests, security checks, and release criteria
- [Security Notes](docs/SECURITY.md) — authentication, uploads, privacy, and deployment considerations
- [Architecture](docs/ARCHITECTURE.md) — frontend, backend, database, and ML service structure

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | HTML5, Tailwind CSS, vanilla JavaScript ES modules |
| Camera and pose analysis | MediaPipe Pose, Web Speech API |
| Backend | Node.js, Express |
| Database | MySQL or MariaDB through `mysql2/promise` |
| ML inference | Python, FastAPI, scikit-learn, NumPy, pandas |
| Authentication | JSON Web Tokens and bcrypt |
| Validation and security | Zod, Helmet, CORS, Express Rate Limit |
| Scheduling and uploads | `node-cron`, Multer |
| Optional text assistance | Anthropic Claude SDK |
| Gym management | Role-protected `/api/gym` routes and `frontend/admin.html` portal |

Tailwind CSS is compiled locally for production; the frontend does not load Tailwind from its CDN.
After changing Tailwind classes, rebuild the stylesheet from the repository root with:

```bash
npm ci
npm run build:css
```

GitHub Pages builds the stylesheet automatically during deployment.

## Machine Learning Models and Verification

The optional Python FastAPI service serves three serialized scikit-learn model bundles. Runtime
inference uses compressed `joblib` files. The diet classifier is optional and does not drive Diet
Planner targets, which use disclosed formula estimates.

| Module | Artifact | Dataset status | Reported performance |
| --- | --- | --- | --- |
| Nutrition | `smart_gym_diet_model.joblib` | Project source is documented as Kaggle `ziya07/diet-recommendations-dataset`, described as synthetic/simulated | Accuracy/F1 `1.000`; a retrievable baseline and raw dataset are still required for independent reproduction |
| Pose | `smart_gym_cv_pose_model.joblib` | Public Kaggle MediaPipe exercise landmark data; raw export and notebook are not committed | CV macro F1 `0.8635`; pose-state accuracy `0.8982`; exercise accuracy `0.9273` |
| Fatigue/injury | `smart_gym_fatigue_injury_model.joblib` | Project source is described as synthetic/simulated Kaggle sports telemetry | Held-out ROC-AUC `0.9206`; accuracy `0.8849` |

See [`ml_service/MODEL_CARD.md`](ml_service/MODEL_CARD.md) for limitations, bias, security,
provenance caveats, and deployment guidance. Training data and notebooks are not currently
committed, so the metrics above are artifact-reported values and not yet independently reproducible
from a fresh clone.

Prescription analysis is rule-based and matches exercise names and recognized limitations against
the app's exercise library. The file `ml_service/models/smart_gym_prescription_model.pkl`, if
present, is an inactive legacy artifact: it predicts medical-condition classes and associated free
text, not Smart Gym exercise IDs. It is not loaded by the FastAPI service, is not converted by the
repository conversion script, and has no `/predict/prescription` endpoint. Do not use its output as
a diagnosis or as exercise-safety guidance.

> [!WARNING]
> The fatigue/injury model is not clinically validated. It is based on synthetic/simulated data
> in the project description and must be presented only as educational workload guidance.
> `joblib` and `pkl` artifacts can execute code while loading; load only trusted repository builds.

## Project Structure

```text
Smart_Gym/
├── frontend/
│   ├── index.html
│   ├── nutrition.html
│   ├── manifest.json
│   ├── sw.js
│   ├── theme.css
│   ├── fitwithai.css
│   ├── icon.svg
│   ├── logo.jpg
│   └── js/
│       ├── app.js
│       ├── landing.js
│       ├── fitwithai.js
│       ├── nutrition.js
│       ├── fatigue.js
│       ├── coach.js
│       ├── exercises.js
│       └── store.js
├── backend/
│   ├── package.json
│   ├── database/
│   │   ├── smart_gym.sql
│   │   └── migrations/
│   │       ├── add_username.sql
│   │       └── add_profile_metrics.sql
│   ├── uploads/
│   │   └── prescriptions/
│   └── src/
│       ├── server.js
│       ├── db.js
│       ├── jobs/
│       ├── middleware/
│       └── routes/
├── ml_service/
│   ├── models/
│   │   ├── smart_gym_diet_model.joblib
│   │   ├── smart_gym_cv_pose_model.joblib
│   │   ├── smart_gym_fatigue_injury_model.joblib
│   │   └── smart_gym_prescription_model.pkl  # inactive; not loaded or served
│   ├── training/
│   │   ├── data/
│   │   ├── convert_pkl_to_joblib.py
│   │   ├── train_diet.py
│   │   ├── train_pose.py
│   │   └── train_fatigue.py
│   ├── MODEL_CARD.md
│   ├── preprocessing.py
│   └── api.py
├── package.json
├── requirements.txt
└── README.md
```

## Requirements

- Node.js 18 or newer
- npm
- Python 3.10 for the pinned ML dependency set (`scikit-learn==1.6.1`)
- XAMPP or a standalone MySQL/MariaDB server
- Google Chrome or Microsoft Edge for the best camera experience
- HTTPS or `localhost` for webcam access

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/abidjim009/Smart_Gym.git
cd Smart_Gym
```

### 2. Start MySQL

Open XAMPP Control Panel and start:

- Apache
- MySQL

Apache is not required for the local Express server, but it is useful for phpMyAdmin.

### 3. Import the database

Open `http://localhost/phpmyadmin`, select **Import**, and choose:

```text
backend/database/smart_gym.sql
```

The SQL file creates and seeds the `smart_gym` database and starter exercise data.

On startup, the backend automatically applies the username and profile-metrics migrations for
existing databases. Its database user needs permission to alter the `users` and `profiles` tables.
The username migration adds the unique username field required for registration; the profile
migration adds gender, height, and weight fields. The SQL files are idempotent manual alternatives.
Existing accounts can continue signing in with email; accounts without a username may also use
their display name when it uniquely identifies them.

### 4. Configure the backend

Create `backend/.env` and update the values for your MySQL installation:

```env
PORT=4000
JWT_SECRET=replace_with_a_long_random_secret
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=smart_gym
GYM_MODE=false
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
ML_SERVICE_URL=http://127.0.0.1:8000
```

Do not use the example JWT secret in a deployed environment.

### 5. Install dependencies and start

From the repository root:

```bash
cd backend
npm install
npm start
```

The server serves both the API and the static files in `frontend`.

Open:

- Application: `http://localhost:4000`
- Health check: `http://localhost:4000/api/health`

A healthy response has the form:

```json
{
  "status": "ok",
  "database": "smart_gym",
  "gymMode": false
}
```

### 6. Start the FastAPI ML service

From the repository root, install Python dependencies and start the unified ML inference server:

```bash
py -3.10 -m pip install -r requirements.txt
py -3.10 -m uvicorn ml_service.api:app --host 127.0.0.1 --port 8000
```

Verify the loaded models at:

```text
http://127.0.0.1:8000/health
```

The backend proxies pose and fatigue predictions through Express. The Diet Planner itself uses
formula-based estimates; the optional diet classifier is available only through the FastAPI
service. If FastAPI is unavailable, the fatigue endpoint uses a deterministic local fallback.
Prescription analysis uses the app's consent-gated rule-based exercise-library matcher. The
prescription `.pkl` artifact listed above is inactive and is not part of the FastAPI model registry.

## Running the Frontend Separately

The frontend can be served as static files from the Express backend. It can also be previewed with VS Code Live Server or a similar static server.

Authentication and API-backed features use:

```text
http://localhost:4000/api
```

If the backend is moved to another host or port, set `window.SMART_GYM_API` in
`frontend/config.js` to its public origin. The client appends `/api` automatically.

## Mobile Camera Testing

Camera access is restricted in non-secure contexts. For local development, use `localhost` or expose the server through an HTTPS tunnel:

```bash
npx localtunnel --port 4000
```

Open the generated HTTPS URL on a device that has camera permission enabled.

## API Overview

Protected endpoints require:

```text
Authorization: Bearer <token>
```

| Area | Main endpoints |
| --- | --- |
| Authentication | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/verify`, `POST /api/auth/forgot`, `POST /api/auth/reset` |
| Profile | `GET/PUT /api/me`, `PUT /api/me/profile`, `PUT /api/me/limitations`, `POST /api/me/export`, `DELETE /api/me` |
| Screening | `GET /api/screening`, `POST /api/screening` |
| Exercises | `GET /api/exercises`, `GET /api/exercises/:id`, `GET /api/exercises/:id/alternatives` |
| Workouts | `GET /api/today`, `POST /api/workouts`, `POST /api/workouts/:id/sets`, `POST /api/workouts/:id/finish`, `GET /api/me/progress` |
| Plans | `GET /api/plans/current`, `GET /api/plans/history`, `POST /api/plans/generate` |
| FitWithAI | `GET/POST /api/fitwithai` |
| Nutrition | `POST /api/nutrition/generate`, `GET /api/nutrition/current`, `POST /api/nutrition/save` |
| Injury risk | `POST /api/predict-injury`, `POST /api/analyze-form` |
| Form coach | `GET /api/live/exercises`, `GET /api/live/rules/:exercise`, `GET/POST /api/live/sessions` |
| Prescriptions | `GET /api/prescriptions`, `POST /api/prescriptions/analyze` |
| Reminders | `GET/PUT /api/me/reminders`, `GET /api/me/notifications` |

## Database

The main schema is in `backend/database/smart_gym.sql`. It includes tables for:

- Users, profiles, health screening, limitations, and consents
- Exercise and alternative-exercise libraries
- Monthly plans, workout sessions, and set logs
- FitWithAI state
- Nutrition plan inputs, targets, and generated meals
- Live pose sessions and numeric repetition/form results
- Prescription files and analyzed results
- Body metrics, reminders, notifications, and subscriptions
- AI usage and audit records

## Privacy and Safety

- Camera frames and uploaded workout videos are processed locally in the browser.
- The backend stores the derived data, such as repetitions and form scores, rather than the video stream.
- Nutrition plans can remain entirely in browser `localStorage`; authenticated plans can optionally be saved to the backend.
- Prescription uploads are explicitly consent-gated.
- Individual gym mode is enabled by default.
- Users can export their data or request account deletion from the athlete settings area.

## Deployment Notes

The repository's GitHub Actions workflow publishes the contents of `frontend/` to GitHub Pages. That deployment does not include MySQL or the Express backend. When `frontend/config.js` has no API URL, registration on GitHub Pages creates a device-local account so users can sign out and sign back in on the same browser. It does not create a server account.

For a complete hosted deployment, deploy `backend/` to a Node.js server and provide:

- A MySQL/MariaDB database
- Environment variables from `backend/.env`
- A persistent or managed upload location for prescription files
- HTTPS for secure browser and camera access
- A same-origin or correctly configured CORS/API URL
