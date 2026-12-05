# Authentication and Security — Smart Gym

## 1. Authentication
| Item | Implementation |
|---|---|
| Registration | zod-validated; age ≥ 16; unique email |
| Password storage | `bcrypt` hash only |
| Session | JWT (`jsonwebtoken`) sent as `Authorization: Bearer <token>` |
| Verification | `GET /api/auth/verify`; `middleware/auth.js` guards protected routes |
| Lockout | Temporary lock after repeated failed logins |
| Recovery | `POST /api/auth/forgot` and `/api/auth/reset` with a time-limited token |

### Recommendations
- Use a long random `JWT_SECRET` (≥ 32 bytes); never use the README sample value outside local development.
- Set a token expiry (e.g. 1–7 days) and re-login on expiry.
- Enforce a password policy (length ≥ 8, not common).
- Do not reveal whether an email exists in forgot/login responses.

## 2. Authorization
- Every query on user data filters by `user_id` from the token, never from the request body.
- Admin routes (`routes/admin.js`) require an admin check.
- Test cross-user access (IDOR) on `/api/workouts/:id/*`, `/api/prescriptions`, `/api/live/sessions`.

## 3. Transport & HTTP Hardening
- `helmet` for security headers (add a CSP that allows MediaPipe/CDN sources).
- `cors` restricted to known origins in production.
- `express-rate-limit` globally; stricter on `/api/auth/*`.
- Use HTTPS in production (required for mobile camera).

## 4. Input Handling
- Validate all bodies/params/queries with zod.
- Use `mysql2` placeholders (`?`) — no string-built SQL.
- Escape/encode user text when rendering (use `textContent`, avoid `innerHTML` with user data) to prevent XSS.

## 5. File Uploads (prescriptions)
- Allow only image, PDF and TXT; enforce size limit in multer.
- Rename files to random names; store in `backend/uploads/prescriptions/` outside any public static path.
- Require consent before upload; allow delete.
- Never execute or render uploaded content server-side.

## 6. Privacy
- **No video leaves the device.** Backend receives only rep counts, scores and tips.
- Consents are recorded in `consents`.
- `POST /api/me/export` provides a JSON export; `DELETE /api/me` removes the account with `ON DELETE CASCADE`.
- Prescription text is sensitive health-related data: minimize logging, restrict access, define retention.
- Add a privacy policy and age notice (16+).

## 7. Secrets Management
| Secret | Where |
|---|---|
| `JWT_SECRET`, DB credentials, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` | `backend/.env` (gitignored) or host secret manager |

Rotate immediately if leaked. Use a dedicated MySQL user with minimal rights instead of `root` with an empty password outside local use.

## 8. Dependencies
- Run `npm audit` regularly; pin versions via `package-lock.json`.
- Keep `requirements.txt` and `package.json` consistent.

## 9. Logging & Audit
Use the `audit` table for sensitive actions (login, export, delete, consent). Do not log passwords, tokens, or prescription contents.

## 10. Security Checklist
- [ ] Strong `JWT_SECRET`, `.env` not in Git
- [ ] HTTPS and restricted CORS in production
- [ ] Rate limits and lockout tested
- [ ] Ownership checks on all routes
- [ ] Upload type/size limits verified
- [ ] XSS and SQL injection tests passed
- [ ] Non-root DB user
- [ ] Backups encrypted
- [ ] Disclaimer visible in app

## 11. Incident Response (basic)
1. Revoke/rotate secrets. 2. Invalidate sessions (change `JWT_SECRET`). 3. Review `audit`. 4. Notify affected users if personal data was exposed. 5. Patch and document.
