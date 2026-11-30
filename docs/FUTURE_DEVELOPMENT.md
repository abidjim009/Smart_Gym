# Future Development — Smart Gym

## Roadmap
### Phase 1 — Stabilize (short term)
- Automated tests (Jest/Vitest + Supertest) for auth, workouts, plans.
- Align dependency versions (`multer`), add ESLint + Prettier.
- Add migrations folder and seed scripts.
- Improve accessibility (contrast audit, ARIA, captions for voice tips).
- Add `JOURNAL.md` entries and CI (GitHub Actions: install, lint, test).

### Phase 2 — Feature Growth
- More Form Coach exercises (push-up, lunge, deadlift, plank hold) with tuned angle rules.
- Rep-quality scoring and per-rep video-free history charts.
- Push notifications (web push using `push_tokens`).
- Exercise substitution based on equipment and pain feedback.
- Nutrition-lite: hydration and protein tracking.
- Multi-language UI (English + Bangla).

### Phase 3 — Platform
- Real payment provider for subscriptions (`subscriptions`, `/api/billing`).
- Wearable import (heart rate, steps).
- Coach/trainer role and **Gym Mode** (`organizations`, member management).
- Native wrappers (Capacitor) for iOS/Android.
- Optional server-side analytics (aggregated, anonymized).

### Phase 4 — Intelligence
- LLM-assisted plan explanations through the Claude API with quota and safety filters.
- MCP server so AI assistants can read a user's plan/progress with consent (see MCP.md).
- Personalized progressive overload suggestions from logged history.

## Technical Debt
| Item | Action |
|---|---|
| Vanilla JS grows large | Split `app.js` into feature modules |
| No automated tests | Phase 1 test suite |
| Manual DB changes | Migration tool (e.g. Knex or node-pg-migrate equivalent for MySQL) |
| Local-only deployment | Docker Compose + HTTPS deployment |

## Deployment Plan
1. Dockerize backend and MySQL.
2. Host on a VPS/PaaS with HTTPS and managed backups.
3. Move secrets to environment/secret manager.
4. Add monitoring (uptime, error tracking).

## Risks to Watch
Medical-claim creep, pose-model accuracy across body types/camera angles, data protection obligations when expanding to new regions.
