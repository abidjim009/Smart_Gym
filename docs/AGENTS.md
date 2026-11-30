# AGENTS.md — Guidance for AI Coding Agents

Read this before changing Smart Gym.

## Project Snapshot
Individual-first fitness PWA. Frontend: vanilla JS ES modules + Tailwind. Backend: Node 18+, Express (`"type": "module"`), MySQL via `mysql2/promise`. On-device pose detection with MediaPipe.

## Commands
```bash
cd backend
npm install
npm start            # http://localhost:4000
```
Database: import `backend/database/smart_gym.sql` through phpMyAdmin (XAMPP).

## Layout
- `frontend/js/` — `app.js`, `landing.js`, `fitwithai.js`, `coach.js`, `exercises.js`, `store.js`
- `backend/src/routes/` — one router per feature
- `backend/src/middleware/auth.js` — JWT guard
- `docs/` — project documentation (update when behavior changes)

## Non-Negotiable Rules
1. **Never send video or frames to the server.** Only numeric reps, scores, and tips.
2. **Safety first:** respect joint limitations; never weaken injury-aware filtering.
3. **Not medical software:** keep the disclaimer; do not add diagnosis language.
4. **Parameterized SQL only.** No string-concatenated queries.
5. **Validate input with zod** on every new route.
6. **Protect routes** with `auth.js`; check resource ownership (`user_id`) on every read/write.
7. **Never commit secrets.** `.env`, API keys, uploads stay out of Git.
8. **Never log passwords, tokens, or prescription contents.**
9. Keep ES module syntax (`import`/`export`), no CommonJS.
10. Users must be 16+.

## Code Style
- 2-space indentation, `const`/`let`, async/await, early returns.
- Small functions; keep UI logic in `app.js`, storage/API calls in `store.js`.
- Follow the 60-30-10 palette (see DESIGN.md): orange = primary CTA only.

## Adding a Feature (checklist)
- [ ] Update DB schema + migration script
- [ ] Add route + zod schema + auth + ownership check
- [ ] Update `store.js` and UI
- [ ] Add/adjust tests (TESTING.md)
- [ ] Update API.md / DATABASE.md
- [ ] Verify guest mode still works

## Do Not
- Add heavy frameworks without discussion.
- Change `GYM_MODE` behavior or fill `organizations` yet.
- Change multer or other dependencies without keeping `package.json` and `requirements.txt` in sync.

## Definition of Done
Feature works in Chrome and mobile viewport, passes manual test cases, has no console errors, and docs are updated.
