import os
import joblib
from contextlib import asynccontextmanager
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from ml_service.preprocessing import (
    build_diet_dataframe,
    build_pose_dataframe,
    build_fatigue_dataframe,
)

MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")
MODEL_FILES = {
    "diet": os.path.join(MODELS_DIR, "smart_gym_diet_model.joblib"),
    "pose": os.path.join(MODELS_DIR, "smart_gym_cv_pose_model.joblib"),
    "fatigue": os.path.join(MODELS_DIR, "smart_gym_fatigue_injury_model.joblib"),
}

registry = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    for key, path in MODEL_FILES.items():
        if os.path.exists(path):
            registry[key] = joblib.load(path)
    yield
    registry.clear()


app = FastAPI(title="Smart Gym Unified ML Inference API", version="1.0.0", lifespan=lifespan)


class NutritionPayload(BaseModel):
    age: int = Field(default=24, ge=14, le=90)
    sex: str = Field(default="male")
    weight: float = Field(default=72.0, ge=35, le=250)
    height: float = Field(default=175.0, ge=120, le=230)
    activity: float = Field(default=1.55)
    goal: str = Field(default="performance")
    dietType: str = Field(default="balanced")
    allergies: str = Field(default="")


class PosePayload(BaseModel):
    exercise: str = Field(default="squats")
    landmarks: list[dict]


class FatiguePayload(BaseModel):
    age: int = Field(default=24, ge=14, le=90)
    sex: str = Field(default="male")
    bmi: float = Field(default=23.0)
    sportType: str = Field(default="Other")
    sleepQuality: float = Field(default=6.5, ge=1.0, le=10.0)
    recoveryScore: float = Field(default=65.0, ge=5.0, le=100.0)
    repSpeed: float = Field(default=1.85, ge=0.2, le=5.0)
    trainingIntensity: float = Field(default=6.5, ge=1.0, le=10.0)
    trainingDuration: float = Field(default=60.0, ge=10.0, le=240.0)
    fatigueIndex: float = Field(default=52.0, ge=10.0, le=300.0)
    sessions: list[dict] = Field(default_factory=list)


@app.get("/health")
def health():
    loaded = {
        k: {
            "loaded": k in registry,
            "enabled": True,
            "available": os.path.isfile(MODEL_FILES[k]),
            "version": registry[k].get("version") if k in registry else None,
            "sklearn_version": registry[k].get("sklearn_version") if k in registry else None,
            "metrics": registry[k].get("metrics") if k in registry else None,
        }
        for k in MODEL_FILES
    }
    return {"status": "ok", "models": loaded}


@app.post("/predict/nutrition")
def predict_nutrition(payload: NutritionPayload):
    artifact = registry.get("diet")
    if not artifact:
        raise HTTPException(status_code=503, detail="Diet joblib model not loaded")

    row_df, base = build_diet_dataframe(payload.model_dump(), artifact)
    model = artifact["model"]
    pred_diet = str(model.predict(row_df)[0])
    probs = dict(zip(artifact["classes"], [round(float(p), 3) for p in model.predict_proba(row_df)[0]]))

    calories = base["calories"]
    protein_per_kg = 2.2 if payload.goal in ("fat_loss", "recomp") else 1.9
    protein_g = int(round(payload.weight * protein_per_kg))

    if payload.dietType == "keto" or pred_diet == "Low_Carb":
        carbs_g = 35 if payload.dietType == "keto" else int(round((calories * 0.22) / 4))
        fat_g = max(40, int(round((calories - protein_g * 4 - carbs_g * 4) / 9)))
    else:
        fat_g = int(round((calories * 0.26) / 9))
        carbs_g = max(50, int(round((calories - protein_g * 4 - fat_g * 9) / 4)))

    return {
        "source": "joblib_ml_model",
        "modelVersion": artifact["version"],
        "recommendedDietStrategy": pred_diet,
        "strategyProbabilities": probs,
        "bmr": base["bmr"],
        "tdee": base["tdee"],
        "bmi": base["bmi"],
        "bmiCategory": base["bmiCategory"],
        "calories": calories,
        "proteinG": protein_g,
        "carbsG": carbs_g,
        "fatG": fat_g,
        "proteinPct": round((protein_g * 4 * 100) / calories),
        "carbsPct": round((carbs_g * 4 * 100) / calories),
        "fatPct": round((fat_g * 9 * 100) / calories),
        "waterLiters": round(payload.weight * 0.035 + 0.6, 1),
    }


@app.post("/predict/pose")
def predict_pose(payload: PosePayload):
    artifact = registry.get("pose")
    if not artifact:
        raise HTTPException(status_code=503, detail="CV pose joblib model not loaded")

    try:
        row_df, symmetry = build_pose_dataframe(payload.landmarks, artifact)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    state_model = artifact["pose_state_model"]
    ex_model = artifact["exercise_model"]

    pred_state = str(state_model.predict(row_df)[0])
    state_conf = float(np.max(state_model.predict_proba(row_df)[0]))
    pred_exercise = str(ex_model.predict(row_df)[0])
    phase = "down" if pred_state.endswith("_down") else "up"

    # Compute technique score (0-100) combining model confidence and left-right joint symmetry
    asymmetry_penalty = min(25.0, (symmetry["kneeDiffDeg"] + symmetry["elbowDiffDeg"]) * 0.35)
    form_score = int(np.clip(round(state_conf * 100.0 - asymmetry_penalty), 45, 100))

    if symmetry["kneeDiffDeg"] > 14.0:
        cue = "Balance weight evenly across both knees."
    elif symmetry["elbowDiffDeg"] > 14.0:
        cue = "Keep both elbows tracking symmetrically."
    elif phase == "down":
        cue = "Strong bottom depth — drive up smoothly."
    else:
        cue = "Clean lockout — maintain core brace."

    return {
        "source": "joblib_ml_model",
        "modelVersion": artifact["version"],
        "detectedExercise": pred_exercise,
        "poseState": pred_state,
        "repPhase": phase,
        "confidence": round(state_conf, 3),
        "formScore": form_score,
        "cue": cue,
        "symmetry": symmetry,
    }


@app.post("/predict/fatigue-risk")
def predict_fatigue_risk(payload: FatiguePayload):
    artifact = registry.get("fatigue")
    if not artifact:
        raise HTTPException(status_code=503, detail="Fatigue & injury joblib model not loaded")

    row_df, indicators = build_fatigue_dataframe(payload.model_dump(), artifact)
    deload_clf = artifact["deload_classifier"]
    tier_clf = artifact["tier_classifier"]
    anom_det = artifact["anomaly_detector"]
    threshold = float(artifact.get("optimal_deload_threshold", 0.229))

    deload_prob = float(deload_clf.predict_proba(row_df)[0, 1])
    tier_code = int(tier_clf.predict(row_df)[0])
    anom_pred = int(anom_det.predict(row_df[artifact["anomaly_features"]])[0])
    is_anomaly = anom_pred == -1
    recommend_deload = deload_prob >= threshold or tier_code == 2

    if recommend_deload:
        risk_level = "High Risk — Early Deload Recommended"
        recommendation = "Reduce working sets by 35–40%, prioritize 8+ hours of sleep, and switch to low-impact mobility for 48–72 hours."
    elif tier_code == 1 or is_anomaly:
        risk_level = "Moderate Caution — Monitor Recovery"
        recommendation = "Keep RPE below 7.5 today, add 500 ml hydration, and avoid adding extra failure sets."
    else:
        risk_level = "Optimal Readiness"
        recommendation = "Biometrics and workload trend are balanced. Proceed with your scheduled progressive overload session."

    return {
        "source": "joblib_ml_model",
        "modelVersion": artifact["version"],
        "deloadRiskProbability": round(deload_prob * 100.0, 1),
        "deloadThresholdPct": round(threshold * 100.0, 1),
        "riskTier": tier_code,
        "riskLevel": risk_level,
        "recommendEarlyDeload": recommend_deload,
        "anomalyDetected": is_anomaly,
        "recommendation": recommendation,
        "indicators": indicators,
    }