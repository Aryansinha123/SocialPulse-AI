"""ASGI deployment with one loopback listener for both static Next and live API."""
import os
from pathlib import Path

from fastapi import HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .main import app, health, metrics, predict

ROOT = Path(__file__).resolve().parents[1]
# Next uses distDir as export output when output='export'.
PUBLIC = Path(os.environ.get("ADINTEL_STATIC_DIR", ROOT / "web" / ".next-blueprint"))
for name in ("index.html", "engagement/index.html", "uplift/index.html", "predict/index.html", "_next"):
    if not (PUBLIC / name).exists():
        raise RuntimeError("Dashboard build missing. Run .\\start_dashboard.ps1 from the project root.")

@app.get("/api/engagement")
def get_bundle():
    return {"health": health(), "metrics": metrics()}


app.add_api_route("/api/engagement", predict, methods=["POST"])

def page(relative):
    path = PUBLIC / relative / "index.html"
    if not path.is_file():
        raise HTTPException(404)
    return FileResponse(path, media_type="text/html", headers={"Cache-Control": "no-cache"})

@app.get("/", include_in_schema=False)
def home():
    return page("")

@app.get("/engagement", include_in_schema=False)
@app.get("/engagement/", include_in_schema=False)
def engagement():
    return page("engagement")

@app.get("/uplift", include_in_schema=False)
@app.get("/uplift/", include_in_schema=False)
def uplift():
    return page("uplift")

@app.get("/predict", include_in_schema=False)
@app.get("/predict/", include_in_schema=False)
def predictor():
    return page("predict")

for route in ("dashboard", "campaigns", "targeting", "simulator", "models", "roadmap", "audiences", "behaviour", "analytics", "explainability", "reports", "settings"):
    def make_page(name):
        def render():
            return page(name)
        return render
    app.add_api_route("/" + route, make_page(route), methods=["GET"], include_in_schema=False)

app.mount("/_next", StaticFiles(directory=PUBLIC / "_next"), name="dashboard-assets")
