import { store } from './store.js';

const API_BASE = 'http://localhost:4000/api';

function getAuthToken() {
  if (store.state.token) return store.state.token;
  return localStorage.getItem('token') || localStorage.getItem('sg_token');
}

function setFatigueLoading(loading) {
  const button = document.querySelector('#form-fatigue-forecast button[type="submit"]');
  const badge = document.getElementById('fatigue-model-badge');
  if (button) {
    button.disabled = loading;
    button.textContent = loading ? 'Analyzing...' : 'Forecast Injury Risk';
  }
  if (loading && badge) badge.textContent = 'Analyzing';
}

function renderLocalHeuristic(payload) {
  const sleep = payload.sleepQuality;
  const fatigue = payload.fatigueIndex;
  const recovery = payload.recoveryScore;
  const riskProb = Math.min(
    95,
    Math.max(8, Math.round((fatigue * 0.65) + ((8 - sleep) * 7) + ((70 - recovery) * 0.15)))
  );
  const highRisk = riskProb >= 45;

  document.getElementById('fatigue-risk-title').textContent =
    highRisk ? 'High Risk — Early Deload Recommended' : 'Optimal Readiness';
  document.getElementById('fatigue-risk-advice').textContent =
    highRisk
      ? 'Take a 48-hour deload and prioritize sleep recovery.'
      : 'Training load and recovery look balanced.';
  document.getElementById('fatigue-risk-prob').textContent = `${riskProb}%`;
  document.getElementById('fatigue-model-badge').textContent = 'Offline Heuristic';
}

function initFatigueForecast() {
  const form = document.getElementById('form-fatigue-forecast');
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const sleepQuality = Number(document.getElementById('fat-sleep').value);
    const fatigueIndex = Number(document.getElementById('fat-soreness').value);
    const recoveryScore = Number(document.getElementById('fat-recovery').value);
    const token = getAuthToken();
    const payload = {
      sleepQuality,
      fatigueIndex,
      recoveryScore,
      repSpeed: 1.85,
      trainingIntensity: 6.8,
      trainingDuration: 60
    };

    setFatigueLoading(true);

    if (!token) {
      renderLocalHeuristic(payload);
      setFatigueLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/predict-injury`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Prediction request failed');

      document.getElementById('fatigue-risk-title').textContent = data.riskLevel;
      document.getElementById('fatigue-risk-advice').textContent = data.recommendation;
      document.getElementById('fatigue-risk-prob').textContent = `${data.deloadRiskProbability}%`;
      document.getElementById('fatigue-model-badge').textContent =
        data.source === 'joblib_ml_model' ? `ML Model v${data.modelVersion || '1.0'}` : 'Offline Heuristic';
    } catch {
      document.getElementById('fatigue-risk-title').textContent = 'Offline Mode — Moderate Monitoring';
      document.getElementById('fatigue-risk-advice').textContent =
        'Start Express (port 4000) and FastAPI (port 8000) for live joblib predictions.';
      document.getElementById('fatigue-risk-prob').textContent = '—';
      document.getElementById('fatigue-model-badge').textContent = 'Offline Heuristic';
    } finally {
      setFatigueLoading(false);
    }
  });
}

initFatigueForecast();
