# Smart Gym

Smart Gym is a full-stack workout and form-coaching web application for individual athletes. It combines adaptive workout planning, set tracking, an exercise library, prescription analysis, and on-device pose detection.

The project includes a browser-based frontend, an Express API, and a MySQL/MariaDB database. Workout video is analyzed in the user's browser and is not uploaded to the server.

**Live frontend:** https://abidjim009.github.io/Smart_Gym/

> [!IMPORTANT]
> The live GitHub Pages URL serves the frontend only. Account, workout, and database features require the local Express and MySQL servers described below.

> [!WARNING]
> Smart Gym provides general fitness guidance and tracking information. It is not medical software and does not diagnose or treat injuries or medical conditions. Consult a qualified professional before beginning an exercise program.

## Features

- Athlete registration and login with JWT authentication
- Body metrics, BMI, goals, equipment preferences, and protected-joint information
- Four-week workout plans and daily readiness-based workout logging
- Exercise search and equipment filtering
- Set, repetition, hold, rest, and workout history tracking
- FitWithAI split planning
- Athlete nutrition planning with calorie, protein, carbohydrate, and hydration targets
- Goal, training-load, diet-preference, allergy, and meal-frequency personalization
- Meal plan generation, local plan adherence tracking, saving, JSON export, and printing
- Fatigue, overtraining, and injury-risk forecasting with FastAPI pickle-model predictions and an offline heuristic fallback
- Live and uploaded-video form coaching with MediaPipe Pose
- Prescription and physio-note analysis for injury precautions and matching exercises
- Local guest/offline mode using browser `localStorage`
- Progress, reminder, consent, data export, and account deletion controls
- PWA manifest and service worker support

## Recent Updates

- Redesigned the landing page and application UI with the current warm ivory, ink, and dusty-teal visual system
- Added a responsive nutrition page with diet, calorie, protein, carbohydrate, fat, hydration, and meal-plan controls
- Added meal-plan adherence tracking, saving, JSON export, printing, and local/offline plan support
- Added unified FastAPI ML inference for nutrition, pose/form analysis, and fatigue/injury prediction
- Added live MediaPipe pose coaching with form scoring, exercise detection, symmetry checks, and repetition cues
- Added fatigue and recovery forecasting with MySQL workout history and pickle-model predictions
- Added prescription/physio-note upload analysis with exercise matching and injury precautions
- Improved JWT authentication, protected API routes, reminders, consent controls, data export, and account deletion
- Added PWA support for installable and offline-friendly frontend behavior
- Updated GitHub Pages deployment to publish the static frontend from `frontend/`
- Added deterministic local fallbacks when the FastAPI ML service or some backend services are unavailable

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

## Project Structure

```text
Smart_Gym/
├── frontend/
│   ├── index.html
│   ├── nutrition.html
│   ├── manifest.json
│   ├── sw.js
│   ├── theme.css
│   ├── icon.svg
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
│   ├── .env
│   ├── package.json
│   ├── database/
│   │   └── smart_gym.sql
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
│   │   ├── smart_gym_diet_model.pkl
│   │   ├── smart_gym_cv_pose_model.pkl
│   │   └── smart_gym_fatigue_injury_model.pkl
│   ├── preprocessing.py
│   └── api.py
├── package.json
├── requirements.txt
└── readme.md
```

## Requirements

- Node.js 18 or newer
- npm
- Python 3.10 or newer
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

### 4. Configure the backend

Review `backend/.env` and update the values for your MySQL installation:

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
py -m pip install -r requirements.txt
py -m uvicorn ml_service.api:app --host 127.0.0.1 --port 8000
```

Verify the loaded models at:

```text
http://127.0.0.1:8000/health
```

The backend proxies diet, pose, and fatigue predictions through Express. If FastAPI is unavailable, nutrition and fatigue endpoints provide deterministic local fallbacks.

## Running the Frontend Separately

The frontend can be served as static files from the Express backend. It can also be previewed with VS Code Live Server or a similar static server.

Authentication and API-backed features use:

```text
http://localhost:4000/api
```

If the backend is moved to another host or port, update `API_BASE` and the direct API URLs in the frontend JavaScript.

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

The repository's GitHub Actions workflow publishes the contents of `frontend/` to GitHub Pages. That deployment does not include MySQL or the Express backend, so pages hosted there should be treated as a static frontend demo.

For a complete hosted deployment, deploy `backend/` to a Node.js server and provide:

- A MySQL/MariaDB database
- Environment variables from `backend/.env`
- A persistent or managed upload location for prescription files
- HTTPS for secure browser and camera access
- A same-origin or correctly configured CORS/API URL
