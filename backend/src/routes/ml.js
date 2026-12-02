import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
const ML_URL = () => process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

// POST /api/analyze-form
router.post('/analyze-form', requireAuth, async (req, res) => {
  try {
    const mlRes = await fetch(`${ML_URL()}/predict/pose`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body)
    });
    const data = await mlRes.json();
    if (!mlRes.ok) return res.status(mlRes.status).json(data);
    res.json(data);
  } catch (err) {
    res.status(503).json({ error: 'CV Pose ML service offline', fallback: true });
  }
});

// POST /api/predict-injury
router.post('/predict-injury', requireAuth, async (req, res) => {
  try {
    // Pull user's recent pose/workout history from MySQL to build longitudinal series
    const [poseRows] = await pool.query(
      'SELECT rep_count, score, confidence, created_at FROM live_sessions WHERE user_id = ? ORDER BY created_at ASC LIMIT 14',
      [req.user.id]
    ).catch(() => [[]]);

    const sessions = poseRows.map((r) => ({
      gait_speed: Math.max(0.8, Math.min(3.2, (Number(r.score || r.confidence || 80) / 100) * 2.1)),
      recovery_score: Number(r.score || r.confidence || 70),
      fatigue_index: Math.max(20, 110 - Number(r.score || r.confidence || 70)),
      sleep_quality: Number(req.body.sleepQuality || 6.5),
      training_intensity: Number(req.body.trainingIntensity || 6.5),
      training_duration: Number(req.body.trainingDuration || 55)
    }));

    // Append current user check-in as the latest point
    sessions.push({
      sleep_quality: Number(req.body.sleepQuality || 6.5),
      recovery_score: Number(req.body.recoveryScore || 65),
      gait_speed: Number(req.body.repSpeed || 1.85),
      training_intensity: Number(req.body.trainingIntensity || 6.5),
      training_duration: Number(req.body.trainingDuration || 60),
      fatigue_index: Number(req.body.fatigueIndex || 52)
    });

    const mlRes = await fetch(`${ML_URL()}/predict/fatigue-risk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...req.body, sessions })
    });

    const data = await mlRes.json();
    if (!mlRes.ok) return res.status(mlRes.status).json(data);
    res.json(data);
  } catch {
    // Deterministic fallback if ML service is not running
    const sleep = Number(req.body.sleepQuality || 6.5);
    const fatigue = Number(req.body.fatigueIndex || 52);
    const riskProb = Math.min(95, Math.max(8, Math.round((fatigue * 0.65) + ((8 - sleep) * 7))));
    res.json({
      source: 'local_fallback',
      deloadRiskProbability: riskProb,
      recommendEarlyDeload: riskProb >= 45,
      anomalyDetected: false,
      riskLevel: riskProb >= 45 ? 'High Risk — Early Deload Recommended' : 'Optimal Readiness',
      recommendation: riskProb >= 45
        ? 'Take a 48-hour deload and prioritize sleep recovery.'
        : 'Training load and recovery look balanced.',
      indicators: {
        acwrRatio: 1.05,
        cumSleepDebt3: Number((Math.max(0, 8 - sleep) * 3).toFixed(1)),
        speedDeclinePct: 0.0,
        strainRecoveryRatio: Number((fatigue / Math.max(1, Number(req.body.recoveryScore || 65))).toFixed(2))
      }
    });
  }
});

export default router;