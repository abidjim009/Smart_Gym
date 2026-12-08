# Setup Guide — Smart Gym

## 1. Prerequisites
- Node.js ≥ 18, npm ≥ 9
- XAMPP ≥ 8 (Apache + MySQL/MariaDB) with phpMyAdmin
- VS Code (recommended), Git
- Chrome, Edge or Firefox with WebGL/WebRTC; a webcam for the Form Coach

## 2. Get the Code
```bash
git clone https://github.com/abidjim009/Smart_Gym.git
cd Smart_Gym
```

## 3. Database
1. Open XAMPP Control Panel → **Start** Apache and MySQL.
2. Go to `http://localhost/phpmyadmin`.
3. **Import** → choose `backend/database/smart_gym.sql` → Go.
4. If the database was created before username sign-in was added, import `backend/database/migrations/add_username.sql` once using phpMyAdmin's **Import** tab. Existing accounts keep email sign-in; they can also use their existing display name if it is unique. New registrations require a unique username.
5. If you imported an older SQL file, run in the **SQL** tab:
```sql
USE smart_gym;
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS gender ENUM('male','female') DEFAULT 'male' AFTER user_id,
  ADD COLUMN IF NOT EXISTS height_cm DECIMAL(5,1) DEFAULT 175.0 AFTER gender,
  ADD COLUMN IF NOT EXISTS weight_kg DECIMAL(5,1) DEFAULT 70.0 AFTER height_cm;

CREATE TABLE IF NOT EXISTS fitwithai_profiles (
  user_id INT PRIMARY KEY,
  state_json JSON NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

## 4. Environment Variables
Create `backend/.env`:
```env
PORT=4000
JWT_SECRET=replace_with_a_long_random_string
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=smart_gym
GYM_MODE=false
GYM_REGISTRATION_CODE=replace_with_a_private_gym_invite_code
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
ML_SERVICE_URL=http://127.0.0.1:8000
```
To enable conversational AI, add a Google Gemini API key to `GEMINI_API_KEY` (or use
`ANTHROPIC_API_KEY` for the existing Claude integration), then restart the backend. Gemini is
preferred when both keys are set. Without either key, the assistant uses local rule-based guidance.
Keep provider keys in `backend/.env`; never put them in frontend code or commit them.
Generate a strong secret:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Never commit `.env`.

## 5. Install and Run
```bash
cd backend
npm install
npm start
```
Expected: `Smart Gym API & PWA running at http://localhost:4000 (GYM_MODE=false)`

## 6. Start the ML Service
```bash
cd ..
py -m pip install -r requirements.txt
py -m uvicorn ml_service.api:app --host 127.0.0.1 --port 8000
```
Verify `http://127.0.0.1:8000/health`. The diet, pose, and fatigue `.joblib` models are enabled
and loaded by `ml_service/api.py`. Prescription analysis uses the app's rule-based
exercise-library matcher; no medical-condition classifier is shipped.

## 6. Verify
- App: `http://localhost:4000`
- Health: `http://localhost:4000/api/health` → `{"status":"ok","database":"smart_gym","gymMode":false}`

## 7. Mobile Camera Testing
Phones need HTTPS for the camera:
```bash
npx localtunnel --port 4000
```
Open the printed HTTPS URL on the phone.

## 8. Dependency Note
Install all backend packages listed in `requirements.txt`. Use one multer version consistently (`^2.5.0` in `package.json`).

## 9. Common Setup Problems
See [DEBUGGING.md](DEBUGGING.md).
