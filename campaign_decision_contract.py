"""Validate aggregate-only budget-decision exports from the Colab replay."""
from policy_contract import (
    BENCHMARK as POLICY, BUDGETS, CI, DELTA, FILES as POLICY_FILES, RATE, STATIC,
    close, finite, keys, need, validate as validate_baseline,
)

KIND = "criteo-campaign-decision"
FILES = ("criteo-campaign-decision-metrics.json", "criteo-campaign-decision-manifest.json")
BENCHMARK = "criteo_campaign_decision_v1"
METHOD = "paired-stratified-bootstrap-max-z-v1"
CONFIDENCE = 0.95
REPLICATES = 1999
EXTRA = {"bootstrap_se_visits", "simultaneous_lower95_visits", "decision_eligible"}
DECISION_MANIFEST = {"decision_revision": "simultaneous-trust-gate-v1",
                     "simultaneous_method": METHOD, "confidence_level": CONFIDENCE}


def validate(data, manifest, digest):
    need(keys(manifest, (*STATIC, "training_runtime", "metrics_sha256", "completed_utc", *DECISION_MANIFEST))
         and all(type(manifest[k]) is type(v) and manifest[k] == v for k,v in DECISION_MANIFEST.items())
         and manifest["benchmark"] == BENCHMARK and manifest["metrics_file"] == FILES[0]
         and type(manifest["bootstrap_replicates"]) is int and manifest["bootstrap_replicates"] == REPLICATES,
         "Invalid campaign-decision manifest.")
    need(keys(data, ("schema_version","benchmark","scope","highlight_budget_pct","validation","test",
                     "validation_priority","simultaneous")) and data["benchmark"]==BENCHMARK,
         "Unexpected campaign-decision export fields.")
    family = data["simultaneous"]
    need(keys(family, ("method","confidence_level","replicates","critical_value","family_budget_pct"))
         and family["method"]==METHOD and family["confidence_level"]==CONFIDENCE
         and type(family["replicates"]) is int and family["replicates"]==REPLICATES
         and family["family_budget_pct"]==BUDGETS and all(type(x) is int for x in family["family_budget_pct"]),
         "Invalid simultaneous interval family.")
    critical=family["critical_value"]
    need(critical is None or (finite(critical,1000) and critical>=0), "Invalid critical value.")
    held=data["test"]
    need(isinstance(held,dict) and isinstance(held.get("policies"),list)
         and len(held["policies"])==len(BUDGETS)
         and all(isinstance(r,dict) and EXTRA.issubset(r) for r in held["policies"]),
         "Expected four aggregate policy rows.")
    old_manifest={k:v for k,v in manifest.items() if k not in DECISION_MANIFEST}
    old_manifest.update(benchmark=POLICY,metrics_file=POLICY_FILES[0],bootstrap_replicates=STATIC["bootstrap_replicates"])
    old_data={k:v for k,v in data.items() if k not in {"validation_priority","simultaneous"}}
    old_data.update(benchmark=POLICY,test={**held,"policies":[{k:v for k,v in r.items() if k not in EXTRA} for r in held["policies"]]})
    validate_baseline(old_data,old_manifest,digest)
    expected=[r["budget_pct"] for r in sorted((r for r in data["validation"]["policies"] if r["support_pass"]),
                                              key=lambda r:(-r[RATE],r["budget_pct"]))]
    priority=data["validation_priority"]
    need(isinstance(priority,list) and all(type(x) is int for x in priority) and priority==expected,
         "Priority must be determined by the validation estimates only.")
    for r in held["policies"]:
        se,low,eligible=(r[k] for k in ("bootstrap_se_visits","simultaneous_lower95_visits","decision_eligible"))
        need(se is None or (r["support_pass"] and finite(se,1e6) and se>1e-12),
             "Invalid bootstrap standard error.")
        if r["support_pass"] and critical is not None:
            need(se is not None and finite(low,2e9) and low<=r[DELTA] and close(low,r[DELTA]-critical*se),
                 "Invalid simultaneous lower bound.")
        else:
            need(low is None,"Unsupported lower bound.")
        need(eligible is (r["budget_pct"] in priority and r["support_pass"] and low is not None and low>0),
             "Invalid eligibility flag.")
    return data
