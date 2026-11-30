# Testing and QA — Smart Gym

The full test case tables are in the *Smart Gym – 9.10 Testing* document (TC-01…TC-52, API-01…10, SEC, PERF, COMP, USE). This file defines the QA process.

## 1. Test Levels
| Level | Focus | Tools |
|---|---|---|
| Unit | BMI/kcal, rep counter, plan generator, zod schemas | Jest or Vitest |
| Integration | Routes + MySQL, logger ↔ coach | Supertest, Postman |
| System (E2E) | Full user journeys | Manual, Playwright (optional) |
| Security | Auth, injection, uploads | Postman, DevTools, `npm audit` |
| Performance | API latency, FPS | Lighthouse, DevTools |
| Compatibility | Browsers/devices | Chrome, Edge, Firefox, Safari, Android/iOS |
| Usability | Task completion | 5–10 testers |

## 2. Setup for Automated Tests (suggested)
```bash
cd backend
npm install -D vitest supertest
```
Use a separate `smart_gym_test` database and `.env.test`. Reset data before each suite.

Example:
```js
import request from "supertest";
import app from "../src/app.js";

test("GET /api/me without token is 401", async () => {
  const res = await request(app).get("/api/me");
  expect(res.status).toBe(401);
});
```
(Export the Express `app` separately from `listen()` in `server.js` to make this possible.)

## 3. Priority Smoke Tests (run before every release)
1. `/api/health` returns ok.
2. Register → login → Today loads.
3. Log a set; rest timer works.
4. Generate plan; knee flag excludes high-load exercises.
5. Form Coach: camera feed and rep count; network tab shows no video upload.
6. Prescription upload with consent.
7. Export data, delete account.

## 4. Entry / Exit Criteria
- **Entry:** build runs, DB imported, test data ready.
- **Exit:** 100% of P0 cases pass, no open High/Critical bugs, ≥ 90% overall pass, security checklist complete.

## 5. Bug Severity
| Severity | Meaning | Example |
|---|---|---|
| Critical | Data loss, security breach, safety risk | Cross-user data access |
| High | Core feature broken | Cannot log set |
| Medium | Feature degraded, workaround exists | Rest timer offset |
| Low | Cosmetic | Misaligned icon |

## 6. Defect Report Template
```text
ID: BUG-XX | Severity: | Module:
Steps to reproduce:
Expected:
Actual:
Environment (OS/browser/commit):
Evidence (screenshot/log):
Status / Fix:
```

## 7. Manual QA Checklist
- [ ] Responsive at 360px, 768px, 1920px
- [ ] Guest mode works offline
- [ ] PWA installs; offline shell loads
- [ ] Camera denied shows friendly message
- [ ] Contrast meets WCAG AA
- [ ] Disclaimer visible
- [ ] No console errors

## 8. Reporting
Record results in the Test Summary table (pass/fail per category) and keep the defect log updated per release.
