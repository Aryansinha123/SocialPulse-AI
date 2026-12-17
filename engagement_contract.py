"""Deployable, non-executable interchange format for the engagement model."""
from datetime import datetime, timedelta, timezone
from math import cos, exp, fsum, isfinite, log1p, pi, sin

LOCAL = timezone(timedelta(hours=8), "UTC+08:00")
SCHEMA_VERSION = 1
MODEL_NAME = "kuairand_logistic_regression"
NUMERIC = {"duration_log_seconds", "hour_sin", "hour_cos"}
CATEGORICAL = {f"surface={i}" for i in range(15)}


def make_features(duration_ms, tab, time_ms):
    dt = datetime.fromtimestamp(time_ms / 1000, LOCAL)
    theta = (dt.hour * 60 + dt.minute) * 2 * pi / 1440
    return {"duration_log_seconds": log1p(duration_ms / 1000),
            "surface": str(tab), "hour_sin": sin(theta), "hour_cos": cos(theta)}


def validate_model(model):
    if not isinstance(model, dict) or model.keys() != {"schema_version", "model_name", "intercept", "weights"}:
        raise ValueError("Unexpected model payload shape.")
    if model["schema_version"] != SCHEMA_VERSION or model["model_name"] != MODEL_NAME:
        raise ValueError("Unsupported model contract.")
    weights = model["weights"]
    if not isinstance(weights, dict) or not NUMERIC <= weights.keys() or not weights.keys() <= NUMERIC | CATEGORICAL:
        raise ValueError("Model includes unrecognized or missing feature names.")
    for value in [model["intercept"], *weights.values()]:
        if type(value) not in (float, int) or not isfinite(value) or abs(value) > 10000:
            raise ValueError("Model coefficients must be finite and bounded.")
    return model


def probability(model, values):
    w = model["weights"]
    score = fsum([model["intercept"], *(w[n] * values[n] for n in NUMERIC),
                  w.get(f"surface={values['surface']}", 0.0)])
    z = exp(-abs(score))
    return 1 / (1 + z) if score >= 0 else z / (1 + z)

