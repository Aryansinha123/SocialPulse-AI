"""Validate cohort-level audience exports; no individual records accepted."""
from datetime import datetime
from math import ceil, isclose, isfinite
from behaviour_contract import HASH, LOGS

FEATURES={"count","active_days","avg_watch_seconds","long_view_rate","share_0","share_1","share_2","share_3"}

def require(condition):
    if not condition:
        raise ValueError("Audience export did not match its digest or aggregate schema.")

def integer(value, low, high):
    return type(value) is int and low <= value <= high

def number(value, low, high):
    return type(value) in (int,float) and isfinite(value) and low <= value <= high

def validate(data, manifest, digest):
    require(set(manifest)=={"schema_version","dataset","archive_sha256","metrics_file","metrics_sha256","created_at_utc"})
    require(manifest["dataset"]==data.get("dataset")=="KuaiRand-Pure" and manifest["archive_sha256"]==HASH)
    require(manifest["metrics_file"]=="kuairand-audience-metrics.json" and manifest["metrics_sha256"]==digest)
    when=manifest["created_at_utc"]
    require(type(when) is str and len(when)<45 and datetime.fromisoformat(when).utcoffset() is not None)
    require(set(data)=={"schema_version","dataset","timezone","source_logs","holdout_date","training_viewers","selection","segments"})
    require(data["timezone"]=="Asia/Shanghai" and data["holdout_date"]=="2022-05-08" and isinstance(data["source_logs"],list) and len(data["source_logs"])==2 and set(data["source_logs"])==LOGS)
    total=data["training_viewers"]; selection=data["selection"]; segments=data["segments"]
    require(integer(total,40,27285) and isinstance(selection,dict) and set(selection)=={"k","seed","training_probe_rows","silhouette","minimum_pairwise_ari"})
    k=selection["k"]
    require(integer(k,2,6) and selection["seed"]==42 and selection["training_probe_rows"]==min(2000,total)
            and number(selection["silhouette"],-1,1) and number(selection["minimum_pairwise_ari"],.7,1))
    require(isinstance(segments,list) and len(segments)==k)
    for i,s in enumerate(segments,1):
        require(isinstance(s,dict) and set(s)=={"segment_id","train_viewers","training_mean_features","holdout_returning_viewers","holdout_interactions","holdout_long_views","holdout_long_view_rate"})
        train=s["train_viewers"]; returning=s["holdout_returning_viewers"]; rows=s["holdout_interactions"]; positives=s["holdout_long_views"]
        require(s["segment_id"]==f"segment-{i}" and integer(train,max(20,ceil(.01*total)),total) and integer(returning,0,train)
                and integer(rows,returning,15581) and (returning>0 or rows==0) and integer(positives,0,rows))
        rate=s["holdout_long_view_rate"]
        require((rows==0 and rate is None) or (rows>0 and number(rate,0,1) and isclose(rate,positives/rows,abs_tol=1e-10)))
        f=s["training_mean_features"]
        require(isinstance(f,dict) and set(f)==FEATURES and number(f["count"],1,1436609) and number(f["active_days"],1,30)
                and number(f["avg_watch_seconds"],0,86400) and number(f["long_view_rate"],0,1))
        shares=[f[f"share_{j}"] for j in range(4)]
        require(all(number(x,0,1) for x in shares) and isclose(sum(shares),1,abs_tol=1e-8))
    require(sum(s["train_viewers"] for s in segments)==total and sum(s["holdout_interactions"] for s in segments)<=15581)
    return data
