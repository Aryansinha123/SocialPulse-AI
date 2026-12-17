"""Validate bounded, non-executable Colab JSON pairs; never load pickle files."""
from advanced_contract import checked as check_advanced
from campaign_decision_contract import KIND as DECISION_KIND, FILES as DECISION_FILES, validate as validate_decision
from policy_contract import KIND as POLICY_KIND, FILES as POLICY_FILES, validate as validate_policy
import argparse
import hashlib
import json
from math import isclose, isfinite
from pathlib import Path

from engagement_contract import MODEL_NAME, validate_model
from engagement_experiment import checked_experiment
from behaviour_contract import validate as validate_behaviour
from audience_contract import validate as validate_audience

ROOT = Path(__file__).resolve().parent
C_SHA = "2716e1bf0fd157a93b5bf86924d9088419dfbac2022c6cd90030220634f616dc"
K_MD5 = "0820331067a3784d9691136f772b35a7"
FILES = {
    POLICY_KIND: POLICY_FILES,
    DECISION_KIND: DECISION_FILES,
    "engagement": ("engagement-model.json", "engagement-manifest.json"),
    "engagement-xgboost": ("engagement-xgboost-metrics.json", "engagement-xgboost-manifest.json"),
    "audience": ("kuairand-audience-metrics.json", "kuairand-audience-manifest.json"),
    "behaviour": ("kuairand-behaviour-metrics.json", "kuairand-behaviour-manifest.json"),
    "engagement-deepfm": ("engagement-deepfm-metrics.json", "engagement-deepfm-manifest.json"),
    "criteo-xgboost-uplift": ("criteo-xgboost-uplift-metrics.json", "criteo-xgboost-uplift-manifest.json"),
    "uplift": ("criteo-uplift-metrics.json", "criteo-uplift-manifest.json"),
}


def read(path):
    if path.is_symlink() or not path.is_file():
        raise FileNotFoundError(path.name)
    with path.open("rb") as f:
        b = f.read(128 * 1024 + 1)
    if len(b) > 128 * 1024:
        raise ValueError(f"{path.name} exceeds 128 KiB.")
    return b


def decode(blob):
    def pairs(entries):
        obj = {}
        for k, v in entries:
            if k in obj:
                raise ValueError("Duplicate JSON key.")
            obj[k] = v
        return obj
    def invalid(value):
        raise ValueError("Invalid JSON numeric constant.")
    return json.loads(blob, object_pairs_hook=pairs, parse_constant=invalid)


def require(expr, message):
    if not expr:
        raise ValueError(message)


def number(v):
    return type(v) in (int, float) and isfinite(v)


def validated(kind, pair):
    blob, metadata = pair
    data, manifest = decode(blob), decode(metadata)
    require(isinstance(data, dict) and isinstance(manifest, dict)
            and type(data.get("schema_version")) is int
            and type(manifest.get("schema_version")) is int
            and data["schema_version"] == manifest["schema_version"] == 1, "Invalid artifact schema.")
    digest = hashlib.sha256(blob).hexdigest()
    if kind == DECISION_KIND:
        return validate_decision(data, manifest, digest)
    if kind == POLICY_KIND:
        return validate_policy(data, manifest, digest)
    if kind == "engagement":
        require(manifest.get("model_sha256") == digest, "Model/manifest checksum mismatch.")
        require(manifest.get("model_name") == MODEL_NAME
                and manifest.get("dataset") == "KuaiRand-Pure" and manifest.get("archive_md5") == K_MD5
                and manifest.get("interaction_file") == "log_standard_4_22_to_5_08_pure.csv"
                and manifest.get("holdout_day") == "2022-05-08" and manifest.get("holdout_rows") == 15581,
                "Expected the KuaiRand-Pure engagement benchmark export.")
        return validate_model(data)
    if kind in {"engagement-deepfm", "criteo-xgboost-uplift"}:
        return check_advanced(kind, data, manifest, digest, validated)
    if kind == "audience":
        return validate_audience(data, manifest, digest)
    if kind == "behaviour":
        return validate_behaviour(data, manifest, digest)
    if kind == "engagement-xgboost":
        return checked_experiment(data, manifest, digest)
    require(manifest.get("metrics_sha256") == digest, "Metrics/manifest checksum mismatch.")
    require(set(data) == {"schema_version", "benchmark", "outcome", "split_results"}
            and data["benchmark"] == manifest.get("benchmark") == "criteo_uplift_v2_1"
            and data["outcome"] == manifest.get("target") == "visit"
            and manifest.get("archive_sha256") == C_SHA and manifest.get("assignment") == "treatment"
            and manifest.get("features") == [f"f{i}" for i in range(12)],
            "Expected the corrected Criteo visit-uplift export.")
    splits = data["split_results"]
    require(isinstance(splits, dict) and set(splits) == {"validation", "test"}, "Expected validation and test results.")
    for name, row in splits.items():
        require(isinstance(row, dict) and set(row) == {"rows", "treatment_rate", "visit_rate",
                    "expected_random_targeting", "logistic_t_learner"}, "Unexpected aggregate result fields.")
        require(type(row["rows"]) is int and 0 < row["rows"] <= 13979592
                and manifest.get(name + "_rows") == row["rows"]
                and number(row["treatment_rate"]) and 0 < row["treatment_rate"] < 1
                and number(row["visit_rate"]) and 0 <= row["visit_rate"] <= 1, "Invalid aggregate rates/counts.")
        for model in ("expected_random_targeting", "logistic_t_learner"):
            scores = row[model]
            require(isinstance(scores, dict) and set(scores) == {"auuc", "qini"}
                    and all(number(v) and -2 <= v <= 2 for v in scores.values()), "Invalid AUUC/Qini metrics.")
        a, b = row["expected_random_targeting"], row["logistic_t_learner"]
        require(a["qini"] == 0 and isclose(b["qini"], b["auuc"]-a["auuc"], abs_tol=1e-12),
                "Qini does not match the AUUC difference.")
    return splits


def get_pair(kind, folder):
    return tuple(read(folder / name) for name in FILES[kind])


def import_pair(kind, source, destination):
    pair = get_pair(kind, source)
    validated(kind, pair)
    destination.mkdir(parents=True, exist_ok=True)
    require(not destination.is_symlink(), "Destination cannot be a symlink.")
    targets = tuple(destination / n for n in FILES[kind])
    for path, body in zip(targets, pair):
        if path.exists() or path.is_symlink():
            require(read(path) == body, f"{path.name} already exists and differs; nothing was overwritten.")
    for path, body in zip(targets, pair):
        if not path.exists():
            with path.open("xb") as stream:
                stream.write(body)
    require(get_pair(kind, destination) == pair, "Destination did not match the validated pair.")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("kind", choices=FILES)
    p.add_argument("source", type=Path, help="Directory containing both matching Colab JSON files.")
    p.add_argument("--check", action="store_true", help="Validate only; do not write.")
    args = p.parse_args()
    destination = ROOT / "artifacts" / args.kind
    try:
        if args.check:
            validated(args.kind, get_pair(args.kind, args.source))
        else:
            import_pair(args.kind, args.source, destination)
    except (OSError, ValueError, TypeError, OverflowError, RecursionError) as exc:
        p.exit(1, f"Import stopped: {exc}\n")
    print("Validated Colab export." if args.check else f"Validated and installed into {destination}.")
if __name__ == "__main__":
    main()
