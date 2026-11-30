# Product Requirements Document (PRD) — Smart Gym

**Edition:** Individual-First | **Owner:** Md. Abid Hasan | **Status:** Draft v1

## 1. Overview
Smart Gym is a full-stack personal workout planner, daily set logger, and on-device camera form tracker for individual athletes training at home, outdoors, or in a gym. It produces a safe 4-week routine from the user's goal, body metrics, equipment and joint limitations, and evaluates exercise form locally in the browser without uploading video.

> Smart Gym provides general fitness guidance only. It is **not medical software**.

## 2. Problem Statement
Beginners and home athletes struggle to (a) build a routine that fits their equipment and injuries, (b) log training consistently, and (c) know whether their form is safe. Existing apps are either generic, paywalled, or send personal video to the cloud.

## 3. Goals
- G1: Generate a safe, goal-based 4-week plan in under 2 minutes of onboarding.
- G2: Make logging a set a 1–2 tap action.
- G3: Give real-time form feedback with **zero video upload**.
- G4: Respect joint limitations and doctor/physio advice.
- G5: Give users full control of their data (export / delete).

## 4. Non-Goals (current version)
- Medical diagnosis or treatment advice.
- Multi-gym / organization management (`GYM_MODE` reserved, off).
- Payments processing (billing endpoints are placeholders).
- Native mobile apps (PWA only).

## 5. Target Users
| Persona | Description | Key need |
|---|---|---|
| Home beginner | 16+, little equipment | Simple safe routine |
| Injury-aware athlete | Knee / lower back / shoulder / wrist limits | Exercises that avoid high-load joints |
| Self-tracker | Trains regularly | Fast logging, streaks, progress |
| Privacy-conscious user | Dislikes cloud video | On-device analysis |

## 6. Core Features (priority)
| ID | Feature | Priority |
|---|---|---|
| F1 | Registration/login, BMI & kcal calculation, guest mode, PAR-Q+ wizard | P0 |
| F2 | Today dashboard + 4-block set logger + rest timer | P0 |
| F3 | 4-week adaptive plan with deload week | P0 |
| F4 | Form Coach (live camera + video upload, MediaPipe) | P0 |
| F5 | Exercise library with filters, videos, joint warnings | P1 |
| F6 | FitWithAI split planner + GO! player | P1 |
| F7 | Prescription / physio note analyzer | P1 |
| F8 | Progress tracking, streaks, body metrics | P1 |
| F9 | Reminders (node-cron) and quiet hours | P2 |
| F10 | Safety hub: data export, account deletion, consents | P0 |
| F11 | Optional Claude AI text with daily quota | P2 |

## 7. User Stories (samples)
- As a user with a knee limitation, I want high-load knee exercises excluded so I can train safely.
- As a user, I want to tap `+ Log Set` and see a rest timer so I stay focused.
- As a privacy-conscious user, I want form analysis on my device so my video is never uploaded.
- As a user, I want to export or delete all my data at any time.

## 8. Success Metrics
- ≥ 70% of registered users complete onboarding.
- Median time to first logged set < 3 minutes.
- ≥ 15 FPS pose detection on a mid-range laptop.
- 0 video bytes sent to the server (verified via network tests).

## 9. Constraints & Assumptions
- Stack: Node.js 18+, Express, MySQL/MariaDB (XAMPP), vanilla JS frontend.
- Mobile camera needs HTTPS (tunnel for testing).
- Users are 16 or older.

## 10. Risks
| Risk | Mitigation |
|---|---|
| Users treat app as medical advice | Prominent disclaimer, PAR-Q+, consult-a-doctor prompts |
| Inaccurate rep counting | Joint-angle state machines, ±1 rep tolerance, manual override |
| Sensitive prescription data | Consent gate, private upload folder, delete on request |
| Weak default secrets | Strong `JWT_SECRET` in production, `.env` gitignored |
