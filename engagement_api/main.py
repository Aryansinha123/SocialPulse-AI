"""Local FastAPI service. Reading/uploading a pickle is deliberately unsupported."""
import json
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from engagement_contract import MODEL_NAME, make_features, probability
from colab_exports import decode, get_pair, number, validated
from .uplift import router as uplift_router
from .experiments import router as experiments_router

ROOT = Path(__file__).resolve().parents[1]
MAX_BYTES = 128 * 1024
app = FastAPI(title="AdIntel AI - KuaiRand engagement", version="0.1.0")


app.include_router(uplift_router)
app.include_router(experiments_router)


class EngagementRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    duration_ms: int = Field(strict=True, gt=0, le=86_400_000)
    tab: int = Field(strict=True, ge=0, le=14)
    time_ms: int = Field(strict=True, ge=946_684_800_000, lt=4_102_444_800_000)


class EngagementResponse(BaseModel):
    model_name: str
    long_view_probability: float = Field(ge=0.0, le=1.0)
    target: str = "long_view"


def bounded_read(path):
    with path.open("rb") as handle:
        data = handle.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("Artifact exceeds the size limit.")
    return data


def get_model():
    folder = Path(os.getenv("ADINTEL_MODEL_DIR", ROOT / "artifacts" / "engagement"))
    try:
        return validated("engagement", get_pair("engagement", folder)), "ready"
    except FileNotFoundError:
        return None, "missing_artifact"
    except (OSError, ValueError, TypeError, OverflowError, RecursionError):
        return None, "invalid_artifact"


def model_message(state):
    return {
        "ready": "Validated Colab engagement model loaded.",
        "missing_artifact": "Import engagement-model.json and engagement-manifest.json from the same Colab run.",
        "invalid_artifact": "Engagement export failed validation. Use the matching, unedited JSON files from one Colab run.",
    }[state]


@app.get("/health")
def health():
    model, reason = get_model()
    return {"status": "ok", "model_ready": model is not None, "model_state": reason,
            "model_message": model_message(reason)}


@app.get("/metrics")
def metrics():
    source = json.loads(bounded_read(ROOT / "baseline-results.json"))
    return {"dataset": "KuaiRand-Pure", "target": "long_view",
            "evaluation": "chronological holdout", "holdout_date": source["holdout_date"],
            "holdout_rows": source["holdout"]["rows"],
            "reference": source["baseline"]["constant_training_rate"],
            "logistic_regression": source["baseline"]["logistic_regression"],
            "note": "Recorded earlier KuaiRand benchmark; does not make the current server model-ready."}


@app.post("/predict-engagement", response_model=EngagementResponse)
def predict(request: EngagementRequest):
    model, reason = get_model()
    if model is None:
        raise HTTPException(status_code=503, detail={"code": "model_not_ready",
                            "message": model_message(reason),
                            "state": reason})
    values = make_features(request.duration_ms, request.tab, request.time_ms)
    return EngagementResponse(model_name=MODEL_NAME, long_view_probability=probability(model, values))


@app.get("/engagement-results")
def engagement_results():
    """Expose only allowlisted aggregate metrics from the checked Colab export."""
    folder = Path(os.getenv("ADINTEL_MODEL_DIR", ROOT / "artifacts" / "engagement"))
    try:
        pair = get_pair("engagement", folder)
        validated("engagement", pair)
        manifest = decode(pair[1])
        raw = manifest.get("metrics")
        fields = ("log_loss", "roc_auc", "average_precision")
        values = {}
        for name in ("logistic_regression", "constant_training_rate"):
            row = raw.get(name) if isinstance(raw, dict) else None
            if not isinstance(row, dict) or any(not number(row.get(key)) for key in fields):
                raise ValueError("Missing exported metrics.")
            if not 0 <= row["log_loss"] <= 40 or any(not 0 <= row[key] <= 1 for key in fields[1:]):
                raise ValueError("Metrics outside supported ranges.")
            values[name] = {key: row[key] for key in fields}
        samples = manifest.get("sampled_train_rows")
        if type(samples) is not int or not 0 < samples <= 279916:
            raise ValueError("Unexpected training sample size.")
        return {"state": "ready", "dataset": "KuaiRand-Pure", "target": "long_view",
                "holdout_day": manifest["holdout_day"], "holdout_rows": manifest["holdout_rows"],
                "sampled_train_rows": samples, "metrics": values}
    except FileNotFoundError:
        return {"state": "missing_artifact", "message": "No verified Colab evaluation has been imported yet."}
    except (OSError, ValueError, TypeError, OverflowError, RecursionError):
        return {"state": "invalid_artifact", "message": "The imported evaluation could not be verified. Use the model and manifest from the same Colab run."}

@app.get("/behaviour-results")
def behaviour_results():
    folder = Path(os.getenv("ADINTEL_BEHAVIOUR_DIR", ROOT / "artifacts" / "behaviour"))
    try:
        data = validated("behaviour", get_pair("behaviour", folder))
    except FileNotFoundError:
        return {"state":"missing_artifact","message":"No verified KuaiRand behaviour results imported yet."}
    except (ValueError, OSError, TypeError, OverflowError, RecursionError):
        return {"state":"invalid_artifact","message":"Behaviour export failed validation. Use both files from the same Colab run."}
    return {"state":"ready","data":data}

@app.post("/engagement-explanation")
def explain_engagement(request: EngagementRequest):
    model, reason = get_model()
    if model is None:
        raise HTTPException(status_code=503, detail={"message": model_message(reason)})
    x = make_features(request.duration_ms, request.tab, request.time_ms)
    weights = model["weights"]
    terms = {
        "Video duration": weights["duration_log_seconds"] * x["duration_log_seconds"],
        "Recommendation tab": weights.get("surface=" + x["surface"], 0.0),
        "Time of day": weights["hour_sin"] * x["hour_sin"] + weights["hour_cos"] * x["hour_cos"],
    }
    return {"model_name": MODEL_NAME, "scale": "log_odds", "intercept": model["intercept"],
            "terms": terms, "probability": probability(model, x)}

@app.get("/audience-results")
def audience_results():
    folder = Path(os.getenv("ADINTEL_AUDIENCE_DIR", ROOT / "artifacts" / "audience"))
    try:
        data = validated("audience", get_pair("audience", folder))
    except FileNotFoundError:
        return {"state":"missing_artifact","message":"No eligible audience run has been imported. A Colab run with no stable segments produces no export."}
    except (ValueError, OSError, TypeError, OverflowError, RecursionError):
        return {"state":"invalid_artifact","message":"Audience export failed validation; use both JSONs from the same eligible Colab run."}
    return {"state":"ready","data":data}

@app.get("/advanced-benchmarks")
def advanced_benchmarks():
    reports = {}
    for kind in ("engagement-deepfm", "criteo-xgboost-uplift"):
        try:
            result = validated(kind, get_pair(kind, ROOT / "artifacts" / kind))
            reports[kind] = {"state":"ready", **result}
        except FileNotFoundError:
            reports[kind] = {"state":"missing_artifact"}
        except (ValueError, OSError, TypeError, OverflowError, RecursionError):
            reports[kind] = {"state":"invalid_artifact"}
    return reports

@app.get("/demo-checks")
def demo_checks_status():
    from demo_checks import demo_status
    return demo_status()


@app.get("/criteo-targeting-policy")
def targeting_policy():
    kind = "criteo-targeting-policy"
    folder = ROOT / "artifacts" / kind
    try:
        data = validated(kind, get_pair(kind, folder))
    except FileNotFoundError:
        return {"state": "missing_artifact", "message": "Awaiting both Criteo policy JSONs from one Colab run."}
    except (ValueError, OSError, TypeError, OverflowError, RecursionError):
        return {"state": "invalid_artifact", "message": "The installed policy export did not pass verification. Use the two matching Colab files."}
    return {"state": "ready", "data": data}


@app.get("/criteo-campaign-decision")
def campaign_decision_status():
    kind = "criteo-campaign-decision"
    try:
        data = validated(kind, get_pair(kind, ROOT / "artifacts" / kind))
    except FileNotFoundError:
        return {"state": "missing_artifact", "data": None}
    except (ValueError, OSError, TypeError, OverflowError, RecursionError):
        return {"state": "invalid_artifact", "data": None}
    return {"state": "ready", "data": data}
