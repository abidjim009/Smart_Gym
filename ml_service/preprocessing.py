import math
import numpy as np
import pandas as pd

# MediaPipe 33 landmark index mapping matching smart_gym_cv_pose_model.joblib
LANDMARK_NAMES = [
    "nose", "left_eye_inner", "left_eye", "left_eye_outer",
    "right_eye_inner", "right_eye", "right_eye_outer",
    "left_ear", "right_ear", "mouth_left", "mouth_right",
    "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
    "left_wrist", "right_wrist", "left_pinky_1", "right_pinky_1",
    "left_index_1", "right_index_1", "left_thumb_2", "right_thumb_2",
    "left_hip", "right_hip", "left_knee", "right_knee",
    "left_ankle", "right_ankle", "left_heel", "right_heel",
    "left_foot_index", "right_foot_index"
]
LM_INDEX = {name: idx for idx, name in enumerate(LANDMARK_NAMES)}

ANGLE_TRIPLETS = {
    "right_elbow_right_shoulder_right_hip": ("right_elbow", "right_shoulder", "right_hip"),
    "left_elbow_left_shoulder_left_hip": ("left_elbow", "left_shoulder", "left_hip"),
    "right_knee_mid_hip_left_knee": ("right_knee", "mid_hip", "left_knee"),
    "right_hip_right_knee_right_ankle": ("right_hip", "right_knee", "right_ankle"),
    "left_hip_left_knee_left_ankle": ("left_hip", "left_knee", "left_ankle"),
    "right_wrist_right_elbow_right_shoulder": ("right_wrist", "right_elbow", "right_shoulder"),
    "left_wrist_left_elbow_left_shoulder": ("left_wrist", "left_elbow", "left_shoulder"),
}

DISTANCE_PAIRS = [
    ("left_shoulder", "left_wrist"),
    ("right_shoulder", "right_wrist"),
    ("left_hip", "left_ankle"),
    ("right_hip", "right_ankle"),
    ("left_hip", "left_wrist"),
    ("right_hip", "right_wrist"),
    ("left_shoulder", "left_ankle"),
    ("right_shoulder", "right_ankle"),
    ("left_hip", "right_wrist"),
    ("right_hip", "left_wrist"),
    ("left_elbow", "right_elbow"),
    ("left_knee", "right_knee"),
    ("left_wrist", "right_wrist"),
    ("left_ankle", "right_ankle"),
    ("left_hip_avg", "left_wrist_left_ankle"),
    ("right_hip_avg", "right_wrist_right_ankle"),
]


def _angle_deg(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    ba = a - b
    bc = c - b
    denom = np.linalg.norm(ba) * np.linalg.norm(bc)
    if denom < 1e-8:
        return 0.0
    cos_val = np.clip(np.dot(ba, bc) / denom, -1.0, 1.0)
    return float(np.degrees(np.arccos(cos_val)))


def build_diet_dataframe(payload: dict, artifact: dict) -> tuple[pd.DataFrame, dict]:
    age = int(payload.get("age", 24))
    sex_raw = str(payload.get("sex", "male")).strip().lower()
    gender = "Female" if sex_raw.startswith("f") else "Male"
    weight_kg = float(payload.get("weight", 72.0))
    height_cm = int(round(float(payload.get("height", 175.0))))
    activity_mult = float(payload.get("activity", 1.55))
    goal = str(payload.get("goal", "performance")).strip().lower()
    diet_type = str(payload.get("dietType", "balanced")).strip().lower()
    allergies_raw = str(payload.get("allergies", "")).strip().lower()

    bmi = round(weight_kg / ((height_cm / 100.0) ** 2), 2)
    bmr = (
        10.0 * weight_kg + 6.25 * height_cm - 5.0 * age + 5.0
        if gender == "Male"
        else 10.0 * weight_kg + 6.25 * height_cm - 5.0 * age - 161.0
    )
    bmr = round(bmr, 1)
    tdee = round(bmr * activity_mult, 1)

    goal_delta = {"muscle_gain": 350.0, "performance": 0.0, "fat_loss": -450.0, "recomp": -150.0}.get(goal, 0.0)
    target_kcal = max(1300.0, round(tdee + goal_delta, 0))
    cal_balance = round(target_kcal - tdee, 1)

    if bmi < 18.5:
        bmi_cat = "Underweight"
    elif bmi < 25.0:
        bmi_cat = "Normal"
    elif bmi < 30.0:
        bmi_cat = "Overweight"
    else:
        bmi_cat = "Obese"

    if activity_mult <= 1.25:
        act_label = "Sedentary"
    elif activity_mult <= 1.6:
        act_label = "Moderate"
    else:
        act_label = "Active"

    defaults = dict(artifact.get("healthy_defaults", {}))
    allergy_val = "Peanuts" if "peanut" in allergies_raw else ("Gluten" if "gluten" in allergies_raw else defaults.get("Allergies", "None"))
    restriction_val = "Low_Sugar" if diet_type == "keto" else defaults.get("Dietary_Restrictions", "None")

    row_dict = {
        **defaults,
        "Age": age,
        "Weight_kg": weight_kg,
        "Height_cm": height_cm,
        "BMI": bmi,
        "BMR_Baseline": bmr,
        "Activity_Multiplier": activity_mult,
        "Estimated_TDEE": tdee,
        "Calorie_Balance": cal_balance,
        "Daily_Caloric_Intake": target_kcal,
        "Gender": gender,
        "Physical_Activity_Level": act_label,
        "Dietary_Restrictions": restriction_val,
        "Allergies": allergy_val,
        "BMI_Category": bmi_cat,
    }

    df = pd.DataFrame([row_dict])[artifact["feature_cols"]]
    computed_summary = {
        "bmi": bmi,
        "bmiCategory": bmi_cat,
        "bmr": int(round(bmr)),
        "tdee": int(round(tdee)),
        "calories": int(round(target_kcal)),
    }
    return df, computed_summary


def build_pose_dataframe(landmarks: list[dict], artifact: dict) -> tuple[pd.DataFrame, dict]:
    if len(landmarks) < 33:
        raise ValueError("Expected 33 MediaPipe Pose landmarks.")

    coords = np.array([[float(lm["x"]), float(lm["y"]), float(lm.get("z", 0.0))] for lm in landmarks[:33]], dtype=float)

    def get_pt(name: str) -> np.ndarray:
        if name == "mid_hip":
            return 0.5 * (coords[LM_INDEX["left_hip"]] + coords[LM_INDEX["right_hip"]])
        if name == "left_hip_avg":
            return coords[LM_INDEX["left_hip"]]
        if name == "right_hip_avg":
            return coords[LM_INDEX["right_hip"]]
        if name == "left_wrist_left_ankle":
            return 0.5 * (coords[LM_INDEX["left_wrist"]] + coords[LM_INDEX["left_ankle"]])
        if name == "right_wrist_right_ankle":
            return 0.5 * (coords[LM_INDEX["right_wrist"]] + coords[LM_INDEX["right_ankle"]])
        return coords[LM_INDEX[name]]

    mid_hip = get_pt("mid_hip")
    mid_shoulder = 0.5 * (get_pt("left_shoulder") + get_pt("right_shoulder"))
    torso_scale = float(np.linalg.norm(mid_shoulder[:2] - mid_hip[:2]))
    if torso_scale < 1e-4:
        torso_scale = 1.0

    norm_coords = (coords - mid_hip) / torso_scale
    cols = {}

    for i, name in enumerate(LANDMARK_NAMES):
        cols[f"norm_x_{name}"] = norm_coords[i, 0]
        cols[f"norm_y_{name}"] = norm_coords[i, 1]
        cols[f"norm_z_{name}"] = norm_coords[i, 2]

    x_span = float(np.max(coords[:, 0]) - np.min(coords[:, 0]))
    y_span = max(1e-5, float(np.max(coords[:, 1]) - np.min(coords[:, 1])))
    cols["body_aspect_ratio"] = x_span / y_span

    angles_dict = {}
    for angle_name, (p1, p2, p3) in ANGLE_TRIPLETS.items():
        ang = _angle_deg(get_pt(p1), get_pt(p2), get_pt(p3))
        cols[angle_name] = ang
        angles_dict[angle_name] = round(ang, 1)

    for a_name, b_name in DISTANCE_PAIRS:
        pa, pb = get_pt(a_name), get_pt(b_name)
        diff = pb - pa
        dist_3d = float(np.linalg.norm(diff))
        pair_key = f"{a_name}_{b_name}"
        cols[f"norm_{pair_key}"] = dist_3d / torso_scale
        cols[f"norm_x_{pair_key}"] = abs(float(diff[0])) / torso_scale
        cols[f"norm_y_{pair_key}"] = abs(float(diff[1])) / torso_scale
        cols[f"norm_z_{pair_key}"] = abs(float(diff[2])) / torso_scale

    knee_diff = abs(angles_dict["right_hip_right_knee_right_ankle"] - angles_dict["left_hip_left_knee_left_ankle"])
    elbow_diff = abs(angles_dict["right_wrist_right_elbow_right_shoulder"] - angles_dict["left_wrist_left_elbow_left_shoulder"])
    shoulder_diff = abs(angles_dict["right_elbow_right_shoulder_right_hip"] - angles_dict["left_elbow_left_shoulder_left_hip"])

    cols["knee_angle_symmetry_diff"] = knee_diff
    cols["elbow_angle_symmetry_diff"] = elbow_diff
    cols["shoulder_angle_symmetry_diff"] = shoulder_diff

    df = pd.DataFrame([cols])[artifact["engineered_features"]]
    symmetry = {
        "kneeDiffDeg": round(knee_diff, 1),
        "elbowDiffDeg": round(elbow_diff, 1),
        "shoulderDiffDeg": round(shoulder_diff, 1),
        "angles": angles_dict,
    }
    return df, symmetry


def build_fatigue_dataframe(payload: dict, artifact: dict) -> tuple[pd.DataFrame, dict]:
    defaults = dict(artifact.get("sensor_defaults", {}))
    sessions = payload.get("sessions") or []

    # Build a chronological mini-series from recent sessions + current athlete state
    if not sessions:
        sessions = [{
            "sleep_quality": payload.get("sleepQuality", 6.5),
            "recovery_score": payload.get("recoveryScore", 65.0),
            "gait_speed": payload.get("repSpeed", 1.85),
            "training_intensity": payload.get("trainingIntensity", 6.5),
            "training_duration": payload.get("trainingDuration", 60.0),
            "fatigue_index": payload.get("fatigueIndex", 52.0),
        }]

    rows = []
    for s in sessions:
        intensity = float(s.get("training_intensity", payload.get("trainingIntensity", 6.5)))
        duration = float(s.get("training_duration", payload.get("trainingDuration", 60.0)))
        load = float(s.get("training_load", intensity * duration * 1.15))
        rows.append({
            "sleep_quality": float(s.get("sleep_quality", payload.get("sleepQuality", 6.5))),
            "recovery_score": float(s.get("recovery_score", payload.get("recoveryScore", 65.0))),
            "gait_speed": float(s.get("gait_speed", payload.get("repSpeed", 1.85))),
            "training_intensity": intensity,
            "training_duration": duration,
            "training_load": load,
            "fatigue_index": float(s.get("fatigue_index", payload.get("fatigueIndex", 52.0))),
        })

    ts = pd.DataFrame(rows)
    ts["fatigue_roll3_mean"] = ts["fatigue_index"].rolling(3, min_periods=1).mean()
    ts["fatigue_delta_prev"] = ts["fatigue_index"].diff().fillna(0.0)
    ts["sleep_roll3_mean"] = ts["sleep_quality"].rolling(3, min_periods=1).mean()
    ts["sleep_debt_proxy"] = np.maximum(0.0, 8.0 - ts["sleep_quality"])
    ts["cum_sleep_debt_3"] = ts["sleep_debt_proxy"].rolling(3, min_periods=1).sum()
    ts["recovery_roll3_mean"] = ts["recovery_score"].rolling(3, min_periods=1).mean()
    ts["recovery_trend"] = ts["recovery_score"] - ts["recovery_roll3_mean"]
    ts["speed_roll5_mean"] = ts["gait_speed"].rolling(5, min_periods=1).mean()
    ts["speed_decline_pct"] = ((ts["gait_speed"] - ts["speed_roll5_mean"]) / np.maximum(0.1, ts["speed_roll5_mean"])) * 100.0
    ts["acute_load_3"] = ts["training_load"].rolling(3, min_periods=1).mean()
    ts["chronic_load_14"] = ts["training_load"].rolling(14, min_periods=1).mean()
    ts["acwr_ratio"] = ts["acute_load_3"] / np.maximum(1.0, ts["chronic_load_14"])
    ts["strain_recovery_ratio"] = ts["fatigue_index"] / np.maximum(1.0, ts["recovery_score"])

    latest = ts.iloc[-1].to_dict()
    merged = {
        **defaults,
        **latest,
        "age": int(payload.get("age", defaults.get("age", 24))),
        "bmi": float(payload.get("bmi", defaults.get("bmi", 23.0))),
        "gender": "Female" if str(payload.get("sex", "Male")).strip().lower().startswith("f") else "Male",
        "sport_type": str(payload.get("sportType", defaults.get("sport_type", "Other"))),
    }

    df = pd.DataFrame([merged])[artifact["feature_cols"]]
    indicators = {
        "acwrRatio": round(float(latest["acwr_ratio"]), 2),
        "cumSleepDebt3": round(float(latest["cum_sleep_debt_3"]), 1),
        "speedDeclinePct": round(float(latest["speed_decline_pct"]), 1),
        "strainRecoveryRatio": round(float(latest["strain_recovery_ratio"]), 2),
    }
    return df, indicators