"""Convert trusted repository .pkl artifacts to compressed .joblib artifacts.

Only run this script on model files produced by trusted local training code.
Never convert or load an artifact downloaded from an unknown source.
"""

import os
import pickle

import joblib


MODELS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "models"))
ARTIFACT_NAMES = (
    "smart_gym_diet_model",
    "smart_gym_cv_pose_model",
    "smart_gym_fatigue_injury_model",
)


def convert_artifact(base_name: str) -> bool:
    pkl_path = os.path.join(MODELS_DIR, f"{base_name}.pkl")
    joblib_path = os.path.join(MODELS_DIR, f"{base_name}.joblib")

    if not os.path.isfile(pkl_path):
        print(f"Skipping {base_name}: .pkl source not found")
        return False

    with open(pkl_path, "rb") as source:
        bundle = pickle.load(source)

    bundle["serialization"] = "joblib"
    joblib.dump(bundle, joblib_path, compress=3)
    print(
        f"Converted {base_name}: "
        f"{os.path.getsize(pkl_path) / 1024:.1f} KB (.pkl) -> "
        f"{os.path.getsize(joblib_path) / 1024:.1f} KB (.joblib)"
    )
    return True


if __name__ == "__main__":
    os.makedirs(MODELS_DIR, exist_ok=True)
    converted = sum(convert_artifact(name) for name in ARTIFACT_NAMES)
    print(f"Converted {converted} artifact(s).")
