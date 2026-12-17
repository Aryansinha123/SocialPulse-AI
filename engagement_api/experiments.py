"""Read-only results for a separate paired XGBoost/logistic run."""
import os
from pathlib import Path
from fastapi import APIRouter
from colab_exports import ROOT, get_pair, validated

router = APIRouter()

@router.get("/engagement-experiment")
def results():
    folder = Path(os.getenv("ADINTEL_EXPERIMENT_DIR", ROOT / "artifacts" / "engagement-xgboost"))
    try:
        result = validated("engagement-xgboost", get_pair("engagement-xgboost", folder))
    except FileNotFoundError:
        return {"state": "missing_artifact", "message": "No XGBoost evaluation has been imported yet."}
    except (OSError, ValueError, TypeError, OverflowError, RecursionError):
        return {"state": "invalid_artifact", "message": "The XGBoost export could not be verified. Import both JSON files from the same Colab run."}
    return {"state": "ready", **result}
