# Smart Gym User Manual

Smart Gym is a workout planning and tracking application for individual athletes. It helps you build workouts, record training, review progress, use camera based form coaching, and create nutrition plans.

> Smart Gym provides general fitness guidance and tracking information. It is not medical software and does not diagnose or treat injuries or medical conditions.

## 1. Open Smart Gym

### GitHub Pages

Open the published app at:

<https://abidjim009.github.io/Smart_Gym/>

GitHub Pages provides the frontend. If no public backend is configured, account registration creates a device local account. You can sign out and sign back in on the same browser, but the account is not saved to a server.

### Local installation

For server backed accounts and database synchronization:

1. Start MySQL or MariaDB.
2. Start the Smart Gym backend with `npm start` from the `backend` folder.
3. Open `http://localhost:4000`.
4. Confirm that `http://localhost:4000/api/health` reports a healthy database connection.

## 2. Choose an access method

### Explore demo mode

Select **Explore Demo** to open the app immediately. Demo data is stored in your browser with `localStorage`. Use this mode to explore the interface, create plans, log workouts, and test the main features without creating an account.

### Create an account

Select **Join Now** or **Create Account**, then enter:

- Display name
- Unique username
- Email address
- Password
- Age
- Gender
- Height and height unit
- Weight and weight unit
- Training goal
- Available equipment

Select **Create Account & Continue**. With a connected backend, the account is saved to Smart Gym. On GitHub Pages without a configured backend, the app creates a local account for this browser and labels the session **Local Account**.

### Sign in

Use your username or email and password. On GitHub Pages, sign in works for a local account previously created in the same browser. A connected backend is required for server backed sign in from other devices.

## 3. Complete onboarding

After entering the app, complete the setup wizard:

1. Enter or confirm your display name.
2. Choose your training goal.
3. Choose your training experience.
4. Choose available equipment.
5. Set training days and minutes per session.
6. Complete the PAR-Q+ safety questions.
7. Select any joint limitations.

Smart Gym uses your answers to filter exercise suggestions and tailor your workout plan. If a safety answer indicates a concern, the plan uses a recovery focused goal.

You can skip setup and complete it later from **Athlete & Safety**.

## 4. Use the main navigation

The main app includes these areas:

- **Today**: View and complete the scheduled workout.
- **FitWithAI**: Build a multi day workout split.
- **Coach**: Use live camera or uploaded video form coaching.
- **Diet Planner**: Create nutrition targets and flexible meal plans.
- **Library**: Search exercises and filter by equipment.
- **Progress**: Review workouts, streaks, body metrics, and form scores.
- **Athlete & Safety**: Update profile data, limitations, consents, exports, and account settings.

## 5. Complete a workout

1. Open **Today**.
2. Review the session and readiness guidance.
3. Select **Start Workout**.
4. Complete each exercise.
5. Enter reps, hold time, weight, and effort when requested.
6. Select **Log Set** after each set.
7. Use the rest timer between sets.
8. Use **Swap Exercise** when an alternative is needed.
9. Finish the session to save it to your workout history.

When signed in with a connected backend, completed workouts synchronize to the server. In demo mode, they remain in the browser.

## 6. Use FitWithAI

1. Open **FitWithAI**.
2. Answer the questions about your goal, experience, equipment, days, and session length.
3. Review the generated split.
4. Select a day to inspect its exercises.
5. Select **Start Workout** to launch the workout player.
6. Log sets as you complete them.
7. Select **Finish** to save the session.

Select **Edit Answers** or **Rebuild** if the plan does not match your current needs.

## 7. Use Form Coach

The Form Coach processes camera video in the browser.

### Live camera

1. Open **Coach**.
2. Select an exercise.
3. Grant camera permission.
4. Place your full body in view.
5. Follow the setup and movement cues.
6. Review repetitions, form score, symmetry, and coaching tips.

Camera access requires `localhost` or HTTPS. On a phone, use an HTTPS deployment or tunnel.

### Uploaded video

Choose the upload option and select a supported workout video. Keep the full body visible and use good lighting.

Video frames are processed on the device. The app sends derived numeric results only when the optional server analysis is enabled.

## 8. Create a nutrition plan

1. Open **Diet Planner**.
2. Enter or confirm body metrics.
3. Choose your goal, training load, diet preference, and meals per day.
4. Select foods you enjoy.
5. Add exclusions and review them carefully.
6. Select **Generate Plan**.
7. Review estimated calories, protein, carbohydrates, hydration, and meal suggestions.
8. Use **Save Plan**, **Export JSON**, or print the plan.

Nutrition values are estimates. Check ingredients for allergies and consult a qualified professional for medical nutrition needs.

## 9. Review progress

Open **Progress** to review:

- Completed workouts
- Weekly activity
- Workout streaks
- Recent form scores
- Body metrics
- Session history

Use the body metric controls to record changes over time. Export your data regularly if you are using local demo mode.

## 10. Manage safety and privacy

Open **Athlete & Safety** to:

- Update your profile and training preferences.
- Review PAR-Q+ answers.
- Add or remove joint limitations.
- Manage camera and health data consent.
- Export your Smart Gym data as JSON.
- Delete a connected account and its stored data.

Camera frames and workout videos are processed locally in the browser. Keep backend API keys in the backend environment file and never enter them into frontend code.

## 11. Sign out

Select the profile or account button and choose **Sign Out**. The app returns to local guest mode. On GitHub Pages, local demo data remains in the browser unless you clear site data or delete it from the app.

## 12. Troubleshooting

| Problem | Solution |
|---|---|
| Account service unavailable | GitHub Pages needs a configured public backend for server accounts. Use demo mode or configure `frontend/config.js`. |
| Local sign in fails | Start the backend and MySQL, then check `/api/health`. |
| Data disappears | Local demo data is stored in the current browser. Check that site data was not cleared and that private browsing is not being used. |
| Camera does not start | Allow camera permission and use `localhost` or HTTPS. |
| Exercises are missing | Check the equipment filter and remove incompatible joint limitations if appropriate. |
| App looks outdated | Refresh the page after the service worker updates. A hard refresh may be required after a deployment. |
| ML prediction is unavailable | Start the optional FastAPI service. Form Coach and local fallback features can still work without it. |

## 13. Recommended first session

For a quick first use:

1. Choose **Explore Demo**.
2. Complete the onboarding wizard.
3. Open **Today** and review the session.
4. Log one complete workout.
5. Open **Progress** to confirm the session.
6. Open **Diet Planner** and generate an estimate.
7. Open **Athlete & Safety** and export your data.

