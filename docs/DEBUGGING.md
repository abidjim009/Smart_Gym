# Debugging — Smart Gym

## 1. First Checks
1. Is MySQL running in XAMPP?
2. Is the server running? `npm start` in `backend/`.
3. `http://localhost:4000/api/health` OK?
4. Browser DevTools → Console and Network.
5. Check `backend/.env` values.

## 2. Common Problems
| Symptom | Likely cause | Fix |
|---|---|---|
| `ECONNREFUSED 127.0.0.1:3306` | MySQL stopped | Start MySQL in XAMPP |
| `ER_BAD_DB_ERROR` | DB not imported | Import `smart_gym.sql` |
| `Unknown column 'gender'` | Old schema | Run the `ALTER TABLE` snippet in SETUP.md |
| `Access denied for user` | Wrong DB credentials | Fix `DB_USER` / `DB_PASSWORD` |
| `EADDRINUSE :4000` | Port in use | Change `PORT` or stop the other process |
| `Cannot find module` | Missing install | `npm install` in `backend/` |
| `ERR_MODULE_NOT_FOUND` | Missing `.js` extension in ESM import | Use full relative paths with `.js` |
| 401 on every call | Missing/expired token or wrong `JWT_SECRET` | Log in again; keep secret stable |
| 429 Too Many Requests | Rate limit | Wait, or relax limit in dev |
| CORS error | Origin not allowed | Update `cors` config |
| Upload fails | File type/size rejected by multer | Check limits and allowed types; check multer version |
| Camera not starting | Permission denied or not HTTPS | Allow camera; use `localhost` or HTTPS tunnel |
| Pose model fails to load | CDN blocked/offline/CSP | Check Network tab and CSP |
| Low FPS | Heavy device/large video | Close tabs, lower resolution, use Lite model |
| Reps miscounted | Camera angle, framing, thresholds | Full body in frame; tune angles in rules |
| Reminders not firing | Cron not started, quiet hours | Check boot log in `server.js` and settings |
| Stale UI after update | Service worker cache | DevTools → Application → Unregister SW, hard reload |
| Guest data missing | LocalStorage cleared | Re-enter or log in |

## 3. Backend Debugging
```bash
node --inspect src/server.js          # then attach VS Code debugger
```
- Add temporary `console.log` for request bodies (never log passwords or tokens).
- Test routes in Postman with an environment variable for the token.
- Inspect rows in phpMyAdmin or:
```sql
SELECT * FROM workout_sessions ORDER BY id DESC LIMIT 5;
SELECT * FROM audit ORDER BY id DESC LIMIT 20;
```
- Wrap async route handlers so rejected promises return `500` instead of crashing.

## 4. Frontend Debugging
- Console errors first; then Network tab for failed requests and status codes.
- Verify `Authorization` header is present.
- Inspect LocalStorage (Application tab) for guest/session state.
- For the coach: draw landmarks on canvas, log joint angles per frame, and confirm state transitions.

## 5. Debugging Rep Counting
1. Log the angle (e.g. knee) over time.
2. Confirm thresholds for "down" and "up" with hysteresis to avoid double counts.
3. Add a minimum time between reps.
4. Ensure landmark visibility/confidence is above a threshold before counting.

## 6. Debugging Database Issues
- Compare schema with `smart_gym.sql`.
- Check foreign keys when inserts fail (`ER_NO_REFERENCED_ROW`).
- Use `EXPLAIN` on slow queries; add indexes on `user_id` and date columns.

## 7. Network & Mobile
- `npx localtunnel --port 4000`; if the tunnel page shows a reminder screen, continue past it once.
- Confirm the phone browser allows camera for the tunnel domain.

## 8. Reporting a Bug
Include: steps, expected vs actual, browser/OS, console and network errors, screenshot, and whether it reproduces in guest mode. Use the template in TESTING.md.
