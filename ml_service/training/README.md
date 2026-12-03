# ML Training

The existing model bundles are not accompanied by raw datasets or notebooks in this repository.
Before retraining, place documented CSV exports in `data/` and add source, license, version, and
checksum information to `data/DATA.md`.

## Convert trusted existing artifacts

```bash
py -m pip install -r requirements.txt
py ml_service/training/convert_pkl_to_joblib.py
```

This reads only the trusted `.pkl` files already in `ml_service/models/` and writes compressed
`.joblib` artifacts. Do not use this command with downloaded or user-supplied model files.

## Required training additions

The three project datasets need explicit training scripts:

- `train_diet.py`: stratified split, majority baseline, LogisticRegression candidate, 5-fold CV,
  and held-out accuracy/macro-F1/ROC-AUC where applicable.
- `train_pose.py`: subject/frame-safe split, majority baseline, pose and exercise candidate,
  5-fold CV, and confusion/accuracy/F1 reporting.
- `train_fatigue.py`: athlete-grouped split, majority baseline, candidate model and threshold
  tuning, plus accuracy, recall, F1, and ROC-AUC.

Scripts must write `models/evaluation_report.json`, record package versions and dataset hashes,
and exit with an error if required raw CSV files are missing.
