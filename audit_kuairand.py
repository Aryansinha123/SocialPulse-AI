"""Audit one KuaiRand-Pure log and optionally fit a small chronological baseline."""

import argparse
import csv
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
import hashlib
import io
import json
from math import cos, log1p, pi, sin
from pathlib import Path, PurePosixPath
import random
import tarfile

ROOT = Path(__file__).resolve().parent
ARCHIVE = ROOT / "data" / "raw" / "kuairand-pure" / "KuaiRand-Pure.tar.gz"
MEMBER = "log_standard_4_22_to_5_08_pure.csv"
OFFICIAL_MD5 = "0820331067a3784d9691136f772b35a7"
LOCAL = timezone(timedelta(hours=8), "UTC+08:00")


def check_archive():
    digest = hashlib.md5(usedforsecurity=False)
    with ARCHIVE.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != OFFICIAL_MD5:
        raise ValueError("Archive does not match the publisher's KuaiRand-Pure checksum.")


def records():
    # Stream one inspected regular member. Never extract the archive or execute its code.
    with tarfile.open(ARCHIVE, "r:gz") as archive:
        members = [
            member for member in archive.getmembers()
            if PurePosixPath(member.name).name == MEMBER
        ]
        if len(members) != 1:
            raise ValueError(f"Expected exactly one {MEMBER} member.")
        member = members[0]
        path = PurePosixPath(member.name)
        if not member.isfile() or path.is_absolute() or ".." in path.parts or "\\" in member.name:
            raise ValueError(f"Unsafe archive member: {member.name}")
        raw = archive.extractfile(member)
        with io.TextIOWrapper(raw, encoding="utf-8-sig", newline="") as wrapped:
            rows = csv.DictReader(wrapped)
            needed = {"date", "time_ms", "long_view", "duration_ms", "tab"}
            if not needed <= set(rows.fieldnames or []):
                raise ValueError(f"Missing columns: {sorted(needed - set(rows.fieldnames or []))}")
            yield rows.fieldnames
            for row in rows:
                label = row["long_view"]
                if label not in {"0", "1"}:
                    yield None
                    continue
                ms = int(row["time_ms"])
                day_time = datetime.fromtimestamp(ms / 1000, LOCAL)
                yield (row, int(label), ms, day_time)


def audit():
    stream = records()
    headers = next(stream)
    counts = defaultdict(Counter)
    earliest, latest, bad_label, date_disagreement = None, None, 0, 0
    for record in stream:
        if record is None:
            bad_label += 1
            continue
        row, label, ms, day_time = record
        day = day_time.date().isoformat()
        date_disagreement += row["date"].strip() != day_time.strftime("%Y%m%d")
        counts[day][label] += 1
        earliest = ms if earliest is None else min(earliest, ms)
        latest = ms if latest is None else max(latest, ms)
    if len(counts) < 2:
        raise ValueError("At least two labeled dates are required.")
    last_day = max(counts)
    train = sum((c for day, c in counts.items() if day < last_day), Counter())
    test = counts[last_day]
    total = train + test
    split = lambda c: {"rows": sum(c.values()), "long_view_0": c[0],
                       "long_view_1": c[1], "positive_rate": round(c[1] / sum(c.values()), 6)}
    return {
        "archive": str(ARCHIVE.relative_to(ROOT)),
        "archive_md5": OFFICIAL_MD5,
        "archive_bytes": ARCHIVE.stat().st_size,
        "interaction_file": MEMBER,
        "columns": headers,
        "first_timestamp": datetime.fromtimestamp(earliest / 1000, LOCAL).isoformat(),
        "last_timestamp": datetime.fromtimestamp(latest / 1000, LOCAL).isoformat(),
        "holdout_date": last_day,
        "days_with_labels": len(counts),
        "invalid_labels_skipped": bad_label,
        "source_date_disagreements": date_disagreement,
        "all": split(total),
        "train": split(train),
        "holdout": split(test),
    }


def features(row, dt):
    duration = float(row["duration_ms"])
    if not 0 <= duration < float("inf"):
        raise ValueError("Invalid posted video duration.")
    theta = (dt.hour * 60 + dt.minute) * 2 * pi / 1440
    # Explicit allowlist. No watch/engagement outcomes, post-event aggregates, IDs,
    # or holdout date are passed to the model.
    return {"duration_log_seconds": log1p(duration / 1000),
            "surface": str(row["tab"]), "hour_sin": sin(theta), "hour_cos": cos(theta)}


def fit_baseline(info, limit, seed):
    from sklearn.feature_extraction import DictVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import average_precision_score, log_loss, roc_auc_score
    from sklearn.pipeline import make_pipeline

    rng = random.Random(seed)
    last_day = info["holdout_date"]
    prior = info["train"]["positive_rate"]
    train, holdout = [], []
    seen = 0
    stream = records()
    next(stream)
    for record in stream:
        if record is None:
            continue
        row, y, _, dt = record
        if dt.date().isoformat() == last_day:
            holdout.append((features(row, dt), y))
        else:
            seen += 1
            if len(train) < limit:
                train.append((features(row, dt), y))
            else:
                j = rng.randrange(seen)
                if j < limit:
                    train[j] = (features(row, dt), y)

    if seen != info["train"]["rows"] or len(holdout) != info["holdout"]["rows"]:
        raise ValueError("The split row counts differ from the data audit.")
    x_train, y_train = zip(*train)
    x_test, y_test = zip(*holdout)
    model = make_pipeline(DictVectorizer(), LogisticRegression(max_iter=250, random_state=seed))
    model.fit(x_train, y_train)
    proba = model.predict_proba(x_test)[:, 1]

    def metrics(p):
        return {"log_loss": round(log_loss(y_test, p, labels=[0, 1]), 6),
                "roc_auc": round(roc_auc_score(y_test, p), 6),
                "average_precision": round(average_precision_score(y_test, p), 6)}

    return {"sampled_train_rows": len(train), "holdout_rows": len(holdout), "seed": seed,
            "features": ["video duration", "recommendation tab", "time of day"],
            "constant_training_rate": metrics([prior] * len(y_test)),
            "logistic_regression": metrics(proba)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", action="store_true", help="Run logistic regression (requires scikit-learn).")
    parser.add_argument("--train-sample", type=int, default=60000)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    if args.train_sample < 2:
        parser.error("--train-sample must be at least 2.")
    check_archive()
    output = audit()
    if args.baseline:
        output["baseline"] = fit_baseline(output, args.train_sample, args.seed)
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()

