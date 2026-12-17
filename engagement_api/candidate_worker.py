"""Opt-in local worker: warm, digest-pinned KuaiRand XGBoost candidate only.

No socket is opened. A parent Node process exchanges bounded NDJSON over stdio.
The existing logistic route and its interpreter are not involved.
"""
import asyncio
from datetime import datetime, timedelta, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import sys

ROOT = Path(__file__).resolve().parents[1]
CANDIDATE_SHA256 = "f5d268e265b174d1000bbcdc2b7423c178cd1c32abed59df6a4c558beff8e096"
MODEL = "kuairand_xgboost_candidate"
DEFAULT = "kuairand_logistic_regression"
MAX_BODY = 65_536
MAX_FRAME = 6 * MAX_BODY + 1024
MAX_ID = 2**53 - 1
FILE_LIMITS = {
    "engagement-xgboost-model.json": 300_000,
    "engagement-xgboost-preprocess.json": 10_000,
    "engagement-xgboost-parity.json": 12_000,
}
ORDER = sorted(["duration_log_seconds", "hour_cos", "hour_sin"] + [f"surface={i}" for i in range(15)])
FIELDS = {"duration_ms": {"min": 1, "max": 86_400_000}, "tab": {"min": 0, "max": 14},
          "time_ms": {"min": 946_684_800_000, "max": 4_102_444_799_999}}
LOCAL = timezone(timedelta(minutes=480))


def decode(data):
    def unique(pairs):
        result = {}
        for k, v in pairs:
            if k in result:
                raise ValueError("Duplicate key.")
            result[k] = v
        return result

    def nonfinite(_):
        raise ValueError("Nonfinite value.")

    return json.loads(data, object_pairs_hook=unique, parse_constant=nonfinite)


def read_bounded(folder, name, limit):
    path = folder / name
    if path.is_symlink() or not path.is_file():
        raise ValueError("Candidate file missing.")
    with path.open("rb") as file:
        raw = file.read(limit + 1)
    if not 0 < len(raw) <= limit:
        raise ValueError("Candidate file outside size bound.")
    return raw


def candidate_bundle():
    folder = ROOT / "artifacts" / "candidates" / "engagement-xgboost" / CANDIDATE_SHA256
    if folder.resolve(strict=True) != folder:
        raise ValueError("Unexpected candidate directory.")
    raw = read_bounded(folder, "engagement-xgboost-serving-manifest.json", 10_000)
    if hashlib.sha256(raw).hexdigest() != CANDIDATE_SHA256:
        raise ValueError("Candidate manifest digest mismatch.")
    manifest = decode(raw)
    if (manifest["schema_version"] != 1 or manifest["bundle"] != "kuairand_long_view_xgboost_serving_v1"
            or manifest["target"] != "long_view" or manifest["class_order"] != [0, 1]
            or manifest["model_format"] != "native XGBoost JSON (not pickle)"
            or set(manifest["files"]) != set(FILE_LIMITS)):
        raise ValueError("Unsupported pinned candidate schema.")
    ident = manifest["identity"]
    if (ident["dataset"] != "KuaiRand-Pure" or ident["holdout_day"] != "2022-05-08"
            or ident["holdout_rows"] != 15_581 or ident["sampled_train_rows"] != 60_000
            or manifest["training_config"]["n_estimators"] != 180):
        raise ValueError("Unexpected benchmark identity.")
    files = {}
    for name, limit in FILE_LIMITS.items():
        raw = read_bounded(folder, name, limit)
        if manifest["files"][name] != {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}:
            raise ValueError("Candidate file digest mismatch.")
        files[name] = raw
    pre = decode(files["engagement-xgboost-preprocess.json"])
    if not (pre["schema_version"] == 1 and pre["features_in_order"] == ORDER and pre["input_fields"] == FIELDS
            and pre["fixed_utc_offset_minutes"] == 480 and pre["dtype"] == "float32"
            and pre["dense_model_input"] is True
            and pre["tab_to_zero_based_index"] == {str(i): ORDER.index(f"surface={i}") for i in range(15)}
            and pre["missing_category_behavior"] == "all category slots zero"):
        raise ValueError("Unsupported candidate preprocessing.")
    parity = decode(files["engagement-xgboost-parity.json"])
    if parity["schema_version"] != 1 or parity["probability_atol"] != 1e-8 or len(parity["fixtures"]) != 3:
        raise ValueError("Unsupported candidate parity fixture.")
    return manifest, files["engagement-xgboost-model.json"], parity["fixtures"]


def transform(np, values):
    if type(values) is not dict or set(values) != set(FIELDS):
        raise ValueError("Use exactly duration_ms, tab and time_ms.")
    if any(type(values[k]) is not int or not b["min"] <= values[k] <= b["max"] for k, b in FIELDS.items()):
        raise ValueError("Input is outside the supported integer bounds.")
    time = datetime.fromtimestamp(values["time_ms"] / 1000, LOCAL)
    theta = (time.hour * 60 + time.minute) * 2 * math.pi / 1440
    f = {"duration_log_seconds": math.log1p(values["duration_ms"] / 1000),
         "hour_cos": math.cos(theta), "hour_sin": math.sin(theta), f"surface={values['tab']}": 1}
    return np.asarray([[f.get(k, 0) for k in ORDER]], dtype=np.float32)


def application():
    # Isolated candidate interpreter may reuse the existing web runtime libraries by
    # explicit project path. Packages are never installed or altered by this worker.
    sys.path.append(str(ROOT / ".venv" / ("Lib/site-packages" if sys.platform == "win32"
                                        else f"lib/python{sys.version_info.major}.{sys.version_info.minor}/site-packages")))
    extra = os.getenv("ADINTEL_XGBOOST_USER_SITE")
    if extra:
        extra_dir = Path(extra)
        if not extra_dir.is_absolute() or not extra_dir.is_dir():
            raise ValueError("Invalid explicitly configured candidate dependency path.")
        sys.path.append(str(extra_dir.resolve(strict=True)))
    import numpy as np
    import xgboost as xgb
    from .main import EngagementRequest, EngagementResponse
    from .stdio_bridge import app, call

    manifest, raw_model, fixtures = candidate_bundle()
    booster = xgb.Booster(params={"nthread": 1})
    booster.load_model(bytearray(raw_model))
    if booster.num_boosted_rounds() != 180 or booster.num_features() != 18:
        raise ValueError("Unexpected native model shape.")

    def predict(values):
        result = float(booster.inplace_predict(transform(np, values))[0])
        if not 0 <= result <= 1:
            raise ValueError("Invalid candidate probability.")
        return result

    max_error = 0.0
    for fixture in fixtures:
        vec = transform(np, fixture["input"])
        if not np.array_equal(vec[0], np.asarray(fixture["expected_dense_float32"], dtype=np.float32)):
            raise ValueError("Candidate feature parity failed.")
        expected = fixture["expected_long_view_probability"]
        if not math.isfinite(expected) or not 0 <= expected <= 1:
            raise ValueError("Invalid expected reference.")
        max_error = max(max_error, abs(predict(fixture["input"]) - expected))
    if max_error > 1e-8:
        raise ValueError("Candidate prediction parity failed.")

    report = {"state": "ready", "model_name": MODEL, "default_model": DEFAULT,
              "message": "Verified candidate. Logistic regression remains the default.",
              "verification": {"candidate_sha256": CANDIDATE_SHA256,
                               "prediction_parity": {"passed": True, "samples": len(fixtures),
                                                     "max_absolute_error": max_error},
                               "runtime": {"xgboost_version": xgb.__version__, "python_version": platform.python_version(),
                                           "artifact_xgboost_version": manifest["versions"]["xgboost"]},
                               "test_benchmark": {
                                   "source": "Prior isolated loopback HTTP test on this laptop; 60 warm calls each; not current request latency.",
                                   "samples_per_model": 60, "xgboost": {"p50_ms": 15.695, "p95_ms": 31.192},
                                   "logistic": {"p50_ms": 14.886, "p95_ms": 28.979}, "worker_startup_ms": 8630.5263}}}

    @app.get("/api/engagement-candidate")
    def status():
        return report

    @app.post("/api/engagement-candidate", response_model=EngagementResponse)
    def score(req: EngagementRequest):
        return EngagementResponse(model_name=MODEL, long_view_probability=predict(req.model_dump()))
    return call


def emit(out, frame):
    payload = json.dumps(frame, allow_nan=False, separators=(",", ":"))
    if len(payload.encode("utf-8")) > MAX_FRAME:
        raise ValueError("Worker reply exceeds size limit.")
    print(payload, file=out, flush=True)


def main():
    # Keep accidental imports/diagnostics off the NDJSON protocol stream.
    out = sys.stdout
    sys.stdout = sys.stderr
    call = application()
    with asyncio.Runner() as runner:
        emit(out, {"ready": True, "protocol": 1})
        while line := sys.stdin.buffer.readline(MAX_FRAME + 1):
            if len(line) > MAX_FRAME or not line.endswith(b"\n"):
                return 2
            frame = decode(line.decode("utf-8"))
            if (type(frame) is not dict or set(frame) != {"id", "method", "body"}
                    or type(frame["id"]) is not int or not 1 <= frame["id"] <= MAX_ID
                    or frame["method"] not in ("GET", "POST") or type(frame["body"]) is not str):
                return 2
            body = frame["body"].encode("utf-8")
            if len(body) > MAX_BODY or (frame["method"] == "GET" and body):
                emit(out, {"id": frame["id"], "status": 413, "body": {"detail": "Unsupported worker payload."}})
                continue
            try:
                response = runner.run(call(frame["method"], "/api/engagement-candidate", body))
            except Exception:
                response = {"status": 503, "body": {"detail": "Candidate inference unavailable."}}
            emit(out, {"id": frame["id"], **response})
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ImportError, ValueError, KeyError, OverflowError, RecursionError):
        sys.exit(2)  # The parent surfaces a bounded generic readiness error.
