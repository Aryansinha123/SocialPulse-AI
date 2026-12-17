"""Versioned metrics-only contracts for the next Colab experiments."""
import re
import json
from copy import deepcopy
from math import isclose, isfinite
from hashlib import sha256
from engagement_experiment import IDENTITY, CONFIG

DEEPFM = "kuairand_engagement_deepfm_v1"
UPLIFT = "criteo_xgboost_uplift_v1"
STATS = {"log_loss","roc_auc","average_precision"}
UPLIFT_FIELDS = {"schema_version","benchmark","archive_sha256","metrics_sha256","target","assignment","features",
                 "split_seed","sample_total","train_rows","validation_rows","test_rows","metric_revision","metric",
                 "sklearn_version","completed_utc","xgboost_config","xgboost_version","split_fingerprint"}
DEEPFM_FIELDS = {"schema_version","benchmark","metrics_sha256","identity","train_fingerprint","holdout_fingerprint",
                 "fm_config","deepfm_config","logistic_config","sklearn_version","torch_version","trained_at_utc"}

def require(ok):
    if not ok: raise ValueError("Unexpected next-model aggregate or experiment provenance.")

def score(x,low,high):
    return type(x) in (int,float) and isfinite(x) and low<=x<=high

def hash_string(x):
    return isinstance(x,str) and re.fullmatch("[a-f0-9]{64}",x) is not None

def text_field(x):
    return isinstance(x,str) and re.fullmatch("[A-Za-z0-9_.+ :()/-]{1,80}",x) is not None

FM_CONFIG = {"rank":8,"hidden":[],"epochs":15,"batch_size":512,"learning_rate":.005,
             "weight_decay":.0001,"random_state":42}
DEEPFM_CONFIG = {**FM_CONFIG, "hidden":[32,16]}

def checked(kind, data, manifest, digest, base_uplift):
    name = DEEPFM if kind == "engagement-deepfm" else UPLIFT
    require(data.get("benchmark")==manifest.get("benchmark")==name and manifest.get("metrics_sha256")==digest)
    if name==DEEPFM:
        require(set(data)=={"schema_version","benchmark","metrics"} and set(manifest)==DEEPFM_FIELDS
                and manifest["identity"]==IDENTITY and hash_string(manifest["train_fingerprint"])
                and hash_string(manifest["holdout_fingerprint"]) and manifest["fm_config"]==FM_CONFIG and manifest["deepfm_config"]==DEEPFM_CONFIG
                and manifest["logistic_config"]=={"max_iter":250,"random_state":42}
                and all(text_field(manifest[k]) for k in ("sklearn_version","torch_version","trained_at_utc")))
        metrics=data["metrics"]
        require(isinstance(metrics,dict) and set(metrics)=={"constant_training_rate","logistic_regression","fm","deepfm"})
        for row in metrics.values():
            require(isinstance(row,dict) and set(row)==STATS and all(score(v,0,40 if k=="log_loss" else 1) for k,v in row.items()))
        require(metrics["constant_training_rate"]["roc_auc"]==.5)
        return {"metrics":metrics,"holdout_rows":IDENTITY["holdout_rows"],"holdout_day":IDENTITY["holdout_day"]}
    require(set(manifest)==UPLIFT_FIELDS and manifest["metric_revision"]=="signed-ipw-v2"
            and manifest["split_seed"]==42 and manifest["sample_total"]==250000
            and (manifest["train_rows"],manifest["validation_rows"],manifest["test_rows"])==(162500,37500,50000)
            and hash_string(manifest["split_fingerprint"]) and manifest["xgboost_config"]==CONFIG
            and all(text_field(manifest[k]) for k in ("sklearn_version","xgboost_version","completed_utc")))
    require(set(data)=={"schema_version","benchmark","outcome","split_results"}
            and isinstance(data["split_results"],dict) and set(data["split_results"])=={"validation","test"})
    baseline=deepcopy(data)
    for row in baseline["split_results"].values():
        require(isinstance(row,dict) and "xgboost_t_learner" in row)
        stats=row.pop("xgboost_t_learner")
        ref=row.get("expected_random_targeting")
        require(isinstance(stats,dict) and set(stats)=={"auuc","qini"} and all(score(v,-2,2) for v in stats.values())
                and isinstance(ref,dict) and score(ref.get("auuc"),-2,2) and isclose(stats["qini"],stats["auuc"]-ref["auuc"],abs_tol=1e-12))
    baseline["benchmark"]="criteo_uplift_v2_1"
    body=json.dumps(baseline).encode()
    base_uplift("uplift",(body,json.dumps({**manifest,"benchmark":"criteo_uplift_v2_1","metrics_sha256":sha256(body).hexdigest()}).encode()))
    return {"splits":data["split_results"],"metric_revision":manifest["metric_revision"]}
