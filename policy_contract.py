"""Validate the bounded Criteo offline policy replay export (aggregates only)."""
import re
from datetime import datetime
from math import isclose, isfinite

ARCHIVE = "2716e1bf0fd157a93b5bf86924d9088419dfbac2022c6cd90030220634f616dc"
SPLIT = "8e97a2c063016d03ebf9104158f4f320be750c3f788f1c88b1a472cce2728a77"
BENCHMARK = "criteo_targeting_policy_v1"
KIND = "criteo-targeting-policy"
BUDGETS = [5, 10, 20, 40]
FILES = ("criteo-targeting-policy-metrics.json", "criteo-targeting-policy-manifest.json")
STATIC = {
    "schema_version": 1, "benchmark": BENCHMARK, "archive_sha256": ARCHIVE, "archive_bytes": 311422618,
    "archive_rows": 13979592, "split_fingerprint": SPLIT, "split_seed": 42, "sample_total": 250000,
    "train_rows": 162500, "validation_rows": 37500, "test_rows": 50000, "assignment": "treatment",
    "target": "visit", "features": [f"f{i}" for i in range(12)], "training_model": "logistic_t_learner",
    "budget_pct": BUDGETS, "tie_seed": 20261216, "tie_rule": "score descending then seeded permutation in CSV order",
    "metric_revision": "signed-ipw-v2", "allocation_reference": "expected random assignment of same k records",
    "uncertainty_method": "paired percentile bootstrap, fixed arm counts and conditional on frozen model/scores",
    "bootstrap_seed": 20261217, "bootstrap_replicates": 999, "minimum_arm_rows": 50, "minimum_arm_visits": 5,
    "metrics_file": FILES[0],
}
VERSION = re.compile(r"[0-9][0-9A-Za-z.+_-]{0,30}")
TIMESTAMP = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?\+00:00")
RANKED = "model_incremental_visits_vs_assign_none"
RANDOM = "random_incremental_visits_vs_assign_none"
DELTA = "model_minus_random_incremental_visits"
RATE = "model_minus_random_per_1000_selected"
CI = "paired_delta_ci95_visits"


def need(flag, message):
    if not flag:
        raise ValueError(message)


def keys(value, names):
    return isinstance(value, dict) and set(value) == set(names)


def count(x, minimum, maximum):
    return type(x) is int and minimum <= x <= maximum


def finite(x, bound):
    return type(x) in (int, float) and isfinite(x) and abs(x) <= bound


def close(a, b):
    return isclose(a, b, rel_tol=1e-10, abs_tol=1e-8)


def split(value, expected, test):
    need(keys(value, ("rows", "treated", "control", "observed_visits", "estimated_assignment_probability", "policies")),
         "Unexpected policy split fields.")
    n, t, c, v, p = (value[k] for k in ("rows", "treated", "control", "observed_visits", "estimated_assignment_probability"))
    need(count(n, expected, expected) and count(t, 1, n-1) and count(c, 1, n-1) and t+c == n
         and count(v, 0, n) and finite(p, 1) and close(p, t/n), "Invalid split totals.")
    rows = value["policies"]
    need(isinstance(rows, list) and len(rows) == len(BUDGETS), "Invalid policy grid.")
    previous = {"treated": 0, "control": 0, "treated_visits": 0, "control_visits": 0}
    random_rate = None
    for pct, row in zip(BUDGETS, rows):
        need(keys(row, ("budget_pct", "selected", "treated", "control", "treated_visits", "control_visits",
                        "support_pass", RANKED, RANDOM, DELTA, RATE, CI)), "Unexpected policy row fields.")
        k = n*pct//100
        need(count(row["budget_pct"], pct, pct) and count(row["selected"], k, k)
             and count(row["treated"], previous["treated"], min(t,k))
             and count(row["control"], previous["control"], min(c,k))
             and row["treated"]+row["control"] == k, "Invalid allocation/support counts.")
        for arm in ("treated", "control"):
            field = arm+"_visits"
            need(count(row[field], previous[field], min(v, row[arm], previous[field]+row[arm]-previous[arm])),
                 "Invalid nested visit counts.")
        need(row["treated_visits"]+row["control_visits"] <= v and v-row["treated_visits"]-row["control_visits"] <= n-k,
             "Selected visits incompatible with split totals.")
        adequate = (min(row["treated"],row["control"]) >= 50 and min(row["treated_visits"],row["control_visits"]) >= 5)
        need(row["support_pass"] is adequate, "Support flag does not match arm counts.")
        bound = 2*k/min(p,1-p)
        need(all(finite(row[q], bound) for q in (RANKED,RANDOM,DELTA)) and finite(row[RATE],1000*bound/k)
             and close(row[RANKED],row["treated_visits"]/p-row["control_visits"]/(1-p))
             and close(row[DELTA],row[RANKED]-row[RANDOM]) and close(row[RATE],1000*row[DELTA]/k),
             "Inconsistent offline visit estimates.")
        if random_rate is None:
            random_rate = row[RANDOM]/k
        need(close(row[RANDOM], random_rate*k), "Random reference must scale with equal allocation.")
        ci = row[CI]
        if test and adequate:
            need(isinstance(ci,list) and len(ci)==2 and all(finite(x,bound) for x in ci) and ci[0] <= ci[1],
                 "Invalid paired interval.")
        else:
            need(ci is None, "No interval is allowed for this row.")
        previous = {field:row[field] for field in previous}
    # Expected random is k/n multiplied by the whole-split IPW total.
    # Infer the treated visits count and ensure it is a feasible integer.
    total = random_rate*n
    estimated_treated_visits = (total+v/(1-p))*p*(1-p)
    tv = round(estimated_treated_visits)
    need(close(estimated_treated_visits,tv) and previous["treated_visits"] <= tv <= previous["treated_visits"]+t-previous["treated"]
         and previous["control_visits"] <= v-tv <= previous["control_visits"]+c-previous["control"],
         "Random reference inconsistent with randomized split totals.")


def validate(data, manifest, digest):
    need(keys(manifest, (*STATIC, "training_runtime", "metrics_sha256", "completed_utc"))
         and all(type(manifest[k]) is type(expected) and manifest[k]==expected for k,expected in STATIC.items())
         and all(type(v) is int for v in manifest["budget_pct"])
         and manifest["metrics_sha256"] == digest, "Invalid policy manifest or checksum.")
    versions = manifest["training_runtime"]
    need(keys(versions, ("scikit_learn","numpy"))
         and all(isinstance(v,str) and VERSION.fullmatch(v) for v in versions.values()),
         "Invalid runtime version fields.")
    stamp = manifest["completed_utc"]
    need(isinstance(stamp,str) and TIMESTAMP.fullmatch(stamp) and datetime.fromisoformat(stamp).utcoffset().total_seconds()==0,
         "Invalid export timestamp.")
    need(keys(data, ("schema_version","benchmark","scope","highlight_budget_pct","validation","test"))
         and count(data["schema_version"],1,1) and data["benchmark"]==BENCHMARK
         and data["scope"]=="Criteo Uplift v2.1 offline, estimated visits only", "Unexpected policy export schema.")
    split(data["validation"],37500,False)
    split(data["test"],50000,True)
    options = [r for r in data["validation"]["policies"] if r["support_pass"]]
    planned = max(options,key=lambda r:(r[RATE],-r["budget_pct"]))["budget_pct"] if options else None
    highlight = data["highlight_budget_pct"]
    need(highlight is None if planned is None else count(highlight,planned,planned),
         "Highlighted allocation was not selected from validation.")
    return data
