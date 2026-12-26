"""Cross-check the Stage 2 Colab aggregates against the official local log."""
import json
import math
from bisect import bisect_right
from collections import Counter, defaultdict
from statistics import mean

from audit_kuairand import ROOT, OFFICIAL_MD5, check_archive, records

DAYS = ("2022-05-05", "2022-05-06", "2022-05-07")
MODELS = ("constant", "logistic", "xgboost")
EDGES = [10000, 30000, 60000]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def close(a, b):
    return math.isclose(a, b, abs_tol=1e-10)


def check_metrics(metrics, counts, baseline, label):
    n = sum(counts.values())
    require(metrics["n"] == n, label)
    if n < 100:
        require(metrics == {"n": n, "status": "sparse"}, label)
        return
    observed = counts[1] / n
    require(close(metrics["observed"], observed), label)
    for key in ["observed", "predicted", "brier", "ece10"] + (["auc", "ap"] if len(counts)==2 else []):
        require(type(metrics[key]) in (float, int) and 0 <= metrics[key] <= 1, label)
    require(math.isfinite(metrics["loss"]) and metrics["loss"] >= 0, label)
    require(abs(observed - metrics["predicted"]) <= metrics["ece10"] + 1e-7, label)
    if baseline is not None:
        p = baseline
        checks = dict(predicted=p, brier=observed*(1-p)**2+(1-observed)*p**2,
                      loss=-observed*math.log(p)-(1-observed)*math.log1p(-p),
                      ece10=abs(observed-p))
        if len(counts)==2:
            checks.update(auc=0.5, ap=observed)
        require(all(close(metrics[k], v) for k, v in checks.items()), label)


def validate(data):
    require(data["study"] == "stage2_retrospective_v1" and data["archive_md5"] == OFFICIAL_MD5
            and data["duration_edges_ms"] == EDGES and data["timezone"] == "UTC+08:00", "study")
    rows = {(r["day"], r["model"]): r for r in data["results"]}
    require(len(data["results"]) == 9 and set(rows) == {(d,m) for d in DAYS for m in MODELS}, "folds")
    check_archive()
    totals = defaultdict(Counter)
    groups = defaultdict(lambda: defaultdict(Counter))
    stream = records()
    next(stream)
    for record in stream:
        if record is None:
            continue
        row, y, _, dt = record
        duration = int(row["duration_ms"])
        if not 0 < duration <= 86400000:
            continue
        day = dt.date().isoformat()
        totals[day][y] += 1
        if day in DAYS:
            groups[day,"duration"][str(bisect_right(EDGES, duration))][y] += 1
            groups[day,"tab"][row["tab"]][y] += 1
    for (day, model), row in rows.items():
        train = sum((v for k,v in totals.items() if k < day), Counter())
        n = sum(train.values())
        require(row["train_rows"] == n, day)
        p = train[1]/n if model == "constant" else None
        check_metrics(row["overall"], totals[day], p, (day,model))
        for field in ("duration","tab"):
            expected = groups[day,field]
            require(row[field].keys() == expected.keys(), field)
            for key, counts in expected.items():
                check_metrics(row[field][key], counts, p, (day,model,field,key))
            if all(v["n"] >= 100 for v in row[field].values()):
                for metric in ("predicted","loss","brier"):
                    pooled = sum(v["n"]*v[metric] for v in row[field].values())/row["overall"]["n"]
                    # XGBoost probabilities are reduced in float32.
                    tol = 1e-7 if model == "xgboost" and metric == "predicted" else 1e-10
                    require(math.isclose(pooled,row["overall"][metric],abs_tol=tol), metric)
    return rows


if __name__ == "__main__":
    results = validate(json.loads((ROOT / "stage2-validation.json").read_text(encoding="utf8")))
    def avg(model, metric):
        return mean(results[d,model]["overall"][metric] for d in DAYS)
    for model in MODELS:
        print(model, {k:round(avg(model,k),6) for k in ("loss","brier","auc","ap","ece10")})
    for day in DAYS:
        tabs = results[day,"xgboost"]["tab"]
        print(day, "sparse tabs", sum(t["n"]<100 for t in tabs.values()), "gaps (pp)",
              {k:round(100*(t["predicted"]-t["observed"]),2) for k,t in tabs.items() if t["n"]>=100})
    passed = all(results[d,"xgboost"]["overall"]["loss"] < results[d,m]["overall"]["loss"]
                 for d in DAYS for m in ("logistic","constant")) and avg("xgboost","brier") <= avg("logistic","brier")
    print("Advance to independent evaluation:", passed)

