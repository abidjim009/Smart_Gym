# Integration — Smart Gym

## 1. Integration Map
| System | Used for | Where |
|---|---|---|
| MediaPipe Pose Landmarker (`@mediapipe/tasks-vision`) | On-device pose detection | `coach.js` |
| Web Speech Synthesis | Spoken posture tips | `coach.js` |
| MySQL/MariaDB (`mysql2/promise`) | Persistence | `db.js` |
| Anthropic Claude API (`@anthropic-ai/sdk`) | Optional AI text with daily quota | `routes/plans.js` |
| YouTube embeds | Exercise tutorials | `exercises.js`, Library, Prescription |
| node-cron | Daily reminders | `jobs/reminders.js` |
| multer | Prescription uploads | `routes/prescriptions.js` |
| localtunnel | HTTPS for mobile camera tests | dev only |
| Tailwind CSS (CDN v3) | Styling | `index.html` |
| PWA (manifest + service worker) | Install and offline shell | `manifest.json`, `sw.js` |

## 2. MediaPipe
- Load the Lite pose model once and reuse it.
- Run detection on `requestAnimationFrame` (live) or per video frame (upload).
- Keep processing local; send only numeric results.
- Allow the model/WASM hosts in CSP.

## 3. Anthropic Claude API (optional)
```js
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
```
- Feature is disabled when the key is empty.
- Check and increment `ai_usage` before each call; return a quota error when exceeded.
- Keep the model name in config (e.g. `ANTHROPIC_MODEL`) so it can be updated; confirm current names in Anthropic's docs.
- Do not send personal identifiers or prescription text.

## 4. Frontend ↔ Backend
`store.js` wraps `fetch`, adds the Bearer token, handles `401` by logging out, and falls back to LocalStorage in guest mode.

## 5. Form Coach ↔ Today Logger
`📷 Scan` opens the coach with the current exercise; on finish it returns `{ reps, score }` to the logger, which then posts the set.

## 6. Prescription → Plan
Detected joints are saved as limitations (with consent), and matched exercises can be added directly to Today.

## 7. Reminders
Cron reads `reminder_settings`, skips quiet hours, writes to `notifications`, and (future) sends push using `push_tokens`.

## 8. Planned Integrations
Payment provider, web push, wearables, MCP server (see MCP.md, FUTURE_DEVELOPMENT.md).

## 9. Integration Test Checklist
- [ ] Model loads and runs on laptop and phone
- [ ] Quota blocks AI calls after the daily limit
- [ ] Scan result appears in the logger
- [ ] Upload accepts allowed types only
- [ ] Reminder fires at the set time and respects quiet hours
