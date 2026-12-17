"""Allowlisted contract for paired same-run KuaiRand evaluation metrics, not model weights."""
import re
from math import isfinite

BENCHMARK = "kuairand_engagement_xgboost_v1"
IDENTITY = {"dataset": "KuaiRand-Pure",
            "archive_sha256": "c814bf6f3624c0cfae83c57de3df26b2ed206e5c57bab4c4dcbfabbabe20cbf0",
            "interaction_file": "log_standard_4_22_to_5_08_pure.csv", "target": "long_view", "positive_class": 1,
            "holdout_day": "2022-05-08", "holdout_timezone": "UTC+08:00", "holdout_rows": 15581,
            "eligible_train_rows": 279916, "sampled_train_rows": 60000, "seed": 42,
            "sampling": "stream_order_seeded_reservoir_v1",
            "features": ["log1p_duration_seconds", "one_hot_tab", "cyclic_hour_minute_utc_plus_08"]}
CONFIG = {"n_estimators": 180, "max_depth": 3, "learning_rate": 0.05, "subsample": 1.0,
          "colsample_bytree": 1.0, "min_child_weight": 10, "reg_lambda": 1.0,
          "objective": "binary:logistic", "eval_metric": "logloss", "tree_method": "hist",
          "n_jobs": 2, "random_state": 42}


def checked_experiment(data, manifest, digest):
    if (set(data) != {"schema_version", "benchmark", "metrics"}
            or manifest.get("metrics_sha256") != digest
            or data.get("benchmark") != BENCHMARK or manifest.get("benchmark") != BENCHMARK
            or manifest.get("identity") != IDENTITY or manifest.get("xgboost_config") != CONFIG
            or manifest.get("logistic_config") != {"max_iter": 250, "random_state": 42}):
        raise ValueError("The paired XGBoost benchmark does not match the approved protocol or checksum.")
    for key in ("train_fingerprint", "holdout_fingerprint"):
        value = manifest.get(key)
        if not isinstance(value, str) or not re.fullmatch("[0-9a-f]{64}", value):
            raise ValueError("Missing ordered split fingerprint.")
    for key in ("sklearn_version", "xgboost_version", "trained_at_utc"):
        if not isinstance(manifest.get(key), str) or not 0 < len(manifest[key]) <= 80:
            raise ValueError("Missing training metadata.")
    metrics = data["metrics"]
    if not isinstance(metrics, dict) or set(metrics) != {"constant_training_rate", "logistic_regression", "xgboost"}:
        raise ValueError("Expected exactly the three same-run comparison rows.")
    for result in metrics.values():
        if not isinstance(result, dict) or set(result) != {"log_loss", "roc_auc", "average_precision"}:
            raise ValueError("Unexpected evaluation metrics.")
        for key, v in result.items():
            if type(v) not in (int, float) or not isfinite(v) or not 0 <= v <= (40 if key == "log_loss" else 1):
                raise ValueError("Metric outside expected range.")
    if metrics["constant_training_rate"]["roc_auc"] != .5:
        raise ValueError("The reference must be a constant score.")
    return {"metrics": metrics, "holdout_day": IDENTITY["holdout_day"], "holdout_rows": IDENTITY["holdout_rows"],
            "sampled_train_rows": IDENTITY["sampled_train_rows"]}
