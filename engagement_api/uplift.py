"""Read-only API for the aggregate Criteo Colab export."""
import os
from pathlib import Path
from fastapi import APIRouter
from colab_exports import ROOT, get_pair, validated

router = APIRouter()

@router.get("/uplift-results")
def results():
    folder = Path(os.getenv("ADINTEL_UPLIFT_DIR", ROOT / "artifacts" / "uplift"))
    try:
        rows = validated("uplift", get_pair("uplift", folder))
    except FileNotFoundError:
        return {"state": "missing_artifact", "message": "No Criteo results imported. Import both Criteo Colab JSON files."}
    except (OSError, ValueError, TypeError, OverflowError, RecursionError):
        return {"state": "invalid_artifact", "message": "Criteo results did not pass validation. Import the two JSON files from the same Colab run."}
    return {"state": "ready", "splits": rows}
