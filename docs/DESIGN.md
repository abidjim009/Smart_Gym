# Design — Smart Gym

## 1. Design Principles
1. **Readable and calm:** dark UI for low eye strain.
2. **One primary action per screen:** orange is reserved for the main CTA.
3. **Safety visible:** joint badges and warnings always shown where relevant.
4. **Mobile first:** thumb-friendly controls, responsive from 360px to 1920px.
5. **Privacy by design:** camera features state clearly that video stays on device.

## 2. Color System (60-30-10)
| Role | Share | Color | Used for |
|---|---|---|---|
| Main — Midnight Black | 60% | `#0B0D12`, `#121622` | Page canvas, header, cards |
| Secondary — Electric Blue | 30% | `#1E5EFF`, `#3B82F6` | `Log In`, `Scan`, `Sync` buttons, card borders, skeleton lines |
| Accent — Sunset Orange | 10% | `#FF7A1A` (255,122,26) | `Register`, `Start Workout`, `+ Log Set`, active tabs, progress bars |

Accessibility: verify text contrast meets WCAG AA (≥ 4.5:1) for orange/blue on black.

## 3. Typography & Spacing
- System font stack (or one web font) via Tailwind defaults.
- Scale: 12 / 14 / 16 / 20 / 28 px; 8px spacing grid.
- Numeric values (reps, timers) use tabular numbers.

## 4. Layout & Navigation
Single-page app shell in `frontend/index.html`.
- Public: Landing page → Log In / Register.
- App tabs: **Today · FitWithAI · Coach · Prescription · Library · Plan · Progress · Profile/Safety**.

## 5. Key Screens
| Screen | Main elements |
|---|---|
| Landing | Sample routine preview, privacy promise, Log In / Register |
| Register | Name, email, password, age, gender, height (cm/ft), weight (kg/lb), goal, equipment; live BMI & kcal |
| Setup wizard | 4 steps: PAR-Q+, joint limitations, equipment, goal |
| Today | Physiology header, 7-day selector, readiness (Energized / Ready / Sore-Light), intelligence cards, 4-block logger |
| Form Coach | Camera/video view, skeleton overlay, rep counter, tip banner |
| Prescription | Consent checkbox, upload/paste area, detected joints, matched exercises |
| Library | Search, equipment filter, detail with video & warnings |
| Progress | Workouts done, streaks, average form score, history |

## 6. 4-Block Set Logger
1. **Sets Done** `↺ 0` — increments per set, resettable.
2. **Reps / Hold** — toggle between reps and static seconds.
3. **Manual / Scan** — weight/value input or scan result.
4. **Actions** — `+ Log Set` (orange) and `📷 Scan` (blue).

## 7. Component States
Every interactive component needs: default, hover/focus, active, disabled, loading, error. Forms show inline validation messages (zod errors mapped to fields).

## 8. Motion & Feedback
- Rest timer countdown with `-15s`, `+15s`, `Skip`.
- Spoken posture tips (Web Speech Synthesis) with an on-screen duplicate for accessibility and a mute toggle.

## 9. Accessibility Checklist
- Keyboard focus visible; ARIA labels on icon buttons.
- Do not rely on color alone (use icons/text with status colors).
- Captions/text equivalents for spoken tips.
- Touch targets ≥ 44px.

## 10. PWA
`manifest.json` for install, `sw.js` for offline shell caching.
