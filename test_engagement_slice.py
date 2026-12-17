"""Exercise the Next production dashboard and Python bridge through a single listener and hand-authored model.

No fit, training, data transfer, or persistent server is performed here.
Run after "start_dashboard.ps1 -BuildOnly"; this test stores only local run logs under .runtime.
"""
from contextlib import ExitStack
from datetime import datetime
from hashlib import sha256
import json
from math import exp, isclose
import os
from pathlib import Path
import socket
import subprocess
import sys
from time import monotonic, sleep
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import uuid4

import audit_kuairand
from colab_exports import C_SHA, FILES, import_pair
from engagement_experiment import BENCHMARK, CONFIG, IDENTITY
from engagement_contract import MODEL_NAME

ROOT = Path(__file__).resolve().parent


def port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def request(url, body=None, as_json=True):
    req = Request(url, data=None if body is None else json.dumps(body).encode(),
                  headers={"Content-Type": "application/json"})
    try:
        handle = urlopen(req, timeout=32)
    except HTTPError as exc:
        handle = exc
    with handle:
        blob = handle.read()
        return handle.status, json.loads(blob) if as_json else blob.decode()


def wait_for(url, child):
    end = monotonic() + 75
    while monotonic() < end and child.poll() is None:
        try:
            if request(url)[0] == 200:
                return
        except (OSError, URLError, ValueError):
            pass
        sleep(.25)
    raise RuntimeError(f"Server did not become ready: {url}; see local test logs.")


def stop(child):
    if child.poll() is None:
        child.terminate()
        try:
            child.wait(timeout=32)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait(timeout=32)


def fixture(folder):
    data = {"schema_version": 1, "model_name": MODEL_NAME, "intercept": 0.75,
            "weights": {"duration_log_seconds": 0.0, "hour_sin": 0.0, "hour_cos": 0.0}}
    raw = json.dumps(data).encode()
    with (folder / "engagement-model.json").open("xb") as f:
        f.write(raw)
    with (folder / "engagement-manifest.json").open("x", encoding="utf-8") as f:
        json.dump({"schema_version": 1, "model_name": MODEL_NAME,
                   "model_sha256": sha256(raw).hexdigest(), "dataset": "KuaiRand-Pure",
                   "archive_md5": "0820331067a3784d9691136f772b35a7",
                   "interaction_file": "log_standard_4_22_to_5_08_pure.csv",
                   "holdout_day": "2022-05-08", "holdout_rows": 15581, "sampled_train_rows": 60000,
                   "metrics": {"constant_training_rate": {"log_loss": .63, "roc_auc": .5, "average_precision": .32},
                               "logistic_regression": {"log_loss": .59, "roc_auc": .6, "average_precision": .38}}}, f)


def uplift_fixture(folder):
    folder.mkdir()
    key = "criteo_uplift_v2_1"
    row = {"rows": 100, "visit_rate": .4, "treatment_rate": .5,
           "expected_random_targeting": {"auuc": .1, "qini": 0.0},
           "logistic_t_learner": {"auuc": .2, "qini": .1}}
    raw = json.dumps({"schema_version": 1, "benchmark": key, "outcome": "visit",
                      "split_results": {"validation": row, "test": row}}).encode()
    x, y = (folder / name for name in FILES["uplift"])
    x.write_bytes(raw)
    y.write_text(json.dumps({"schema_version": 1, "benchmark": key, "archive_sha256": C_SHA,
                            "metrics_sha256": sha256(raw).hexdigest(), "target": "visit",
                            "assignment": "treatment", "features": [f"f{i}" for i in range(12)],
                            "test_rows": 100, "validation_rows": 100}), encoding="utf-8")


def experiment_fixture(folder):
    folder.mkdir()
    x, y = (folder / name for name in FILES["engagement-xgboost"])
    rows = {
        "constant_training_rate": {"log_loss": .63, "roc_auc": .5, "average_precision": .32},
        "logistic_regression": {"log_loss": .60, "roc_auc": .59, "average_precision": .37},
        "xgboost": {"log_loss": .58, "roc_auc": .61, "average_precision": .39},
    }
    deltas = {"schema_version": 1, "benchmark": BENCHMARK, "metrics": rows}
    raw = json.dumps(deltas).encode()
    x.write_bytes(raw)
    y.write_text(json.dumps({"schema_version": 1, "benchmark": BENCHMARK, "metrics_sha256": sha256(raw).hexdigest(),
                            "identity": IDENTITY, "train_fingerprint": "0" * 64, "holdout_fingerprint": "1" * 64,
                            "xgboost_config": CONFIG, "logistic_config": {"max_iter": 250, "random_state": 42},
                            "sklearn_version": "fixture", "xgboost_version": "fixture", "trained_at_utc": "fixture"}),
                 encoding="utf-8")
    return x, y


def one_holdout_example():
    results = json.loads((ROOT / "baseline-results.json").read_text(encoding="utf-8"))
    day = results["holdout_date"]
    stream = audit_kuairand.records()
    next(stream)
    try:
        for record in stream:
            if record and record[-1].date().isoformat() == day:
                row, _, timestamp, _ = record
                if int(row["duration_ms"]) > 0:
                    return {"duration_ms": int(row["duration_ms"]), "tab": int(row["tab"]), "time_ms": timestamp}
    finally:
        stream.close()
    raise RuntimeError("No valid held-out example was available.")


def run():
    folder = ROOT / ".runtime" / f"test-{uuid4().hex}"
    folder.mkdir(parents=True)
    model = folder / "fixture"
    uplift = folder / "uplift"
    experiment = folder / "experiment"
    source = folder / "source"
    source.mkdir()
    api_port = port()
    api_url = ui_url = f"http://127.0.0.1:{api_port}"
    env = {**os.environ, "ADINTEL_MODEL_DIR": str(model), "ADINTEL_UPLIFT_DIR": str(uplift), "ADINTEL_EXPERIMENT_DIR": str(experiment),
           "PYTHONDONTWRITEBYTECODE": "1"}
    with ExitStack() as scope:
        api_log = scope.enter_context((folder / "dashboard.log").open("xb"))
        next_cli = ROOT / "web" / "node_modules" / "next" / "dist" / "bin" / "next"
        api = subprocess.Popen(["node", str(next_cli), "start", "--hostname", "127.0.0.1", "--port", str(api_port)],
                               cwd=ROOT / "web", env=env, stdout=api_log, stderr=subprocess.STDOUT)
        scope.callback(stop, api)
        wait_for(api_url + "/health", api)
        status, page = request(ui_url, as_json=False)
        assert status == 200 and "Plan a campaign" in page and "Predict long view" not in page
        for route in ("dashboard", "campaigns", "targeting", "simulator", "models", "roadmap", "engagement"):
            assert request(ui_url + "/" + route, as_json=False)[0] == 200
        _, playground = request(ui_url + "/predict", as_json=False)
        assert "Video engagement predictor" in playground
        example = one_holdout_example()
        status, info = request(ui_url + "/api/engagement")
        assert status == 200 and not info["health"]["model_ready"]
        assert info["metrics"]["holdout_rows"] == 15581
        for route in (api_url + "/predict-engagement", ui_url + "/api/engagement"):
            assert request(route, example)[0] == 503
            bad = request(route, {**example, "is_like": 1}); assert bad[0] == 422, (route,bad)
            assert request(route, {**example, "duration_ms": -1})[0] == 422
        status, page = request(ui_url + "/uplift", as_json=False)
        assert status == 200 and "Ad-treatment uplift" in page
        assert request(ui_url + "/uplift-results")[1]["state"] == "missing_artifact"
        fixture(source)
        import_pair("engagement", source, model)
        import_pair("engagement", source, model)  # Same files are a no-op.
        uplift_source = folder / "uplift_source"
        uplift_fixture(uplift_source)
        import_pair("uplift", uplift_source, uplift)
        status, report = request(ui_url + "/uplift-results")
        assert status == 200 and report["splits"]["test"]["logistic_t_learner"]["auuc"] == .2
        wrong = folder / "wrong"
        wrong.mkdir()
        (wrong / FILES["uplift"][0]).write_bytes(b"{}")
        (wrong / FILES["uplift"][1]).write_bytes((uplift_source / FILES["uplift"][1]).read_bytes())
        try:
            import_pair("uplift", wrong, uplift)
        except ValueError:
            assert (uplift_source / FILES["uplift"][0]).read_bytes() == (uplift / FILES["uplift"][0]).read_bytes()
        else:
            raise AssertionError("invalid pair was accepted")
        conflict = folder / "conflict"
        conflict.mkdir()
        (conflict / FILES["uplift"][1]).write_bytes(b"{}")
        try:
            import_pair("uplift", uplift_source, conflict)
        except ValueError:
            assert not (conflict / FILES["uplift"][0]).exists()
        else:
            raise AssertionError("existing differing file was overwritten")
        bad = model / FILES["engagement"][0]
        with bad.open("ab") as stream:
            stream.write(b" ")
        assert request(api_url + "/health")[1]["model_state"] == "invalid_artifact"
        # Restore only our isolated synthetic file, not a user artifact.
        bad.write_bytes((source / FILES["engagement"][0]).read_bytes())
        status, info = request(ui_url + "/api/engagement")
        assert status == 200 and info["health"]["model_ready"]
        exp_url = ui_url + "/engagement-experiment"
        assert request(exp_url)[1]["state"] == "missing_artifact"
        experiment_source = folder / "experiment_source"
        x, y = experiment_fixture(experiment_source)
        import_pair("engagement-xgboost", experiment_source, experiment)
        assert request(exp_url)[1]["metrics"]["xgboost"]["log_loss"] == .58
        with (experiment / x.name).open("ab") as handle:
            handle.write(b" ")
        assert request(exp_url)[1]["state"] == "invalid_artifact"
        try:
            import_pair("engagement-xgboost", experiment_source, experiment)
        except ValueError:
            assert (experiment / x.name).read_bytes().endswith(b" ")
        else:
            raise AssertionError("Malformed existing experiment was overwritten.")
        other = json.loads(y.read_text(encoding="utf-8"))
        other["identity"]["holdout_day"] = "2022-05-07"
        y.write_text(json.dumps(other), encoding="utf-8")
        try:
            import_pair("engagement-xgboost", experiment_source, folder / "invalid_split")
        except ValueError:
            assert not (folder / "invalid_split").exists()
        else:
            raise AssertionError("Experiment for a different test day was accepted.")
        status, report = request(ui_url + "/engagement-results")
        assert status == 200 and report["metrics"]["logistic_regression"]["log_loss"] == .59
        expected = 1 / (1 + exp(-0.75))
        status, direct = request(api_url + "/predict-engagement", example)
        assert status == 200 and isclose(direct["long_view_probability"], expected, abs_tol=1e-12)
        status, proxy = request(ui_url + "/api/engagement", example)
        assert status == 200 and proxy == direct
    print("PASS: page, offline metrics, missing model (503), invalid and leakage input (422),")
    print("and identical same-origin endpoint probabilities from a hand-authored fixture on a held-out input.")
    print("PASS: import, idempotence, no overwrite, digest rejection and Criteo no-data/results UI.")
    print("PASS: paired XGBoost missing/valid/malformed states, split gate and no-overwrite.")
    print("No local model was trained; fixture and test logs stay under", folder.relative_to(ROOT))


if __name__ == "__main__":
    run()

