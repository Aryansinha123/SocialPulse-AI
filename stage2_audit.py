"""Read-only Stage 2 evaluation. Print aggregates only. No fitting or imports into serving."""
import gzip
import hashlib
from collections import defaultdict
from math import log, fsum, isclose

from audit_kuairand import ROOT, records, check_archive
from colab_exports import get_pair, validated, decode
from engagement_contract import make_features, probability


def summarize(rows):
    n = len(rows)
    predicted = fsum(p for p, y in rows) / n
    observed = sum(y for p, y in rows) / n
    return n, predicted, observed


def main():
    check_archive()
    criteo = ROOT / "data/raw/criteo-uplift/criteo-research-uplift-v2.1.csv.gz"
    with criteo.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    if digest != "2716e1bf0fd157a93b5bf86924d9088419dfbac2022c6cd90030220634f616dc":
        raise ValueError("Unexpected Criteo archive")
    with gzip.open(criteo, "rt") as stream:
        print("Criteo", stream.readline().strip())
    for kind in ("engagement-xgboost", "engagement-deepfm", "audience", "behaviour",
                 "uplift", "criteo-xgboost-uplift", "criteo-targeting-policy", "criteo-campaign-decision"):
        validated(kind, get_pair(kind, ROOT / "artifacts" / kind))
        print("Verified", kind)
    pair = get_pair("engagement", ROOT / "artifacts/engagement")
    model = validated("engagement", pair)
    meta = decode(pair[1])
    sample = []
    groups = defaultdict(list)
    stream = records()
    print("KuaiRand", next(stream))
    for record in stream:
        if record is None:
            continue
        row, y, ms, dt = record
        if dt.date().isoformat() != meta["holdout_day"]:
            continue
        duration = int(row["duration_ms"])
        p = probability(model, make_features(duration, int(row["tab"]), ms))
        groups["request_supported", int(0 < duration <= 86400000)].append((p, y))
        sample.append((p, y))
        groups["bin", min(9, int(10*p))].append((p, y))
        groups["duration", sum(duration >= t for t in (10000, 30000, 60000))].append((p, y))
        groups["tab", int(row["tab"])].append((p, y))
    if len(sample) != meta["holdout_rows"]:
        raise ValueError("Holdout count mismatch")
    loss = -fsum(log(p if y else 1-p) for p, y in sample)/len(sample)
    if not isclose(loss, meta["metrics"]["logistic_regression"]["log_loss"], abs_tol=1e-9):
        raise ValueError("Serving score mismatch")
    print("Overall", summarize(sample), "log loss", loss)
    print("Brier", fsum((p-y)**2 for p,y in sample)/len(sample))
    errors = []
    for key, values in sorted(groups.items()):
        n, pred, obs = summarize(values)
        if key[0] == "bin":
            errors.append(n*abs(pred-obs))
        if n >= 100:
            print(key, n, round(pred, 5), round(obs, 5))
        else:
            print(key, n, "too few")
    print("10-bin ECE", fsum(errors)/len(sample))


if __name__ == "__main__":
    main()
