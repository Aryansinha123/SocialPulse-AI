"""Verified aggregate-only KuaiRand behaviour export."""
from datetime import date
from math import isclose, isfinite

LOGS = {"log_standard_4_08_to_4_21_pure.csv","log_standard_4_22_to_5_08_pure.csv"}
HASH = "c814bf6f3624c0cfae83c57de3df26b2ed206e5c57bab4c4dcbfabbabe20cbf0"
ACTIONS = {"long_view","is_like","is_comment","is_forward","is_follow","is_hate"}

def check(condition):
    if not condition: raise ValueError("Behaviour aggregate contract or digest did not match.")

def count(x):
    return type(x) is int and 0 <= x <= 2_000_000

def validate(data, manifest, digest):
    required = {"schema_version","dataset","timezone","source_logs","summary","daily","heatmap","action_totals"}
    check(required <= set(data) <= required | {"source_rows"})
    check(data["dataset"]==manifest.get("dataset")=="KuaiRand-Pure" and data["timezone"]=="Asia/Shanghai")
    check(manifest.get("metrics_file")=="kuairand-behaviour-metrics.json" and manifest.get("metrics_sha256")==digest and manifest.get("archive_sha256")==HASH)
    check(isinstance(data["source_logs"],list) and len(data["source_logs"])==2 and set(data["source_logs"])==LOGS)
    s=data["summary"]; check(isinstance(s,dict) and set(s)=={"interactions","long_views","long_view_rate","first_date","last_date"})
    check(count(s["interactions"]) and s["interactions"]>0 and count(s["long_views"]) and s["long_views"]<=s["interactions"])
    if "source_rows" in data:
        counts = data["source_rows"]
        check(isinstance(counts,dict) and set(counts)==LOGS and all(count(n) for n in counts.values()))
        check(sum(counts.values())==s["interactions"])
    rate=s["long_view_rate"]; check(type(rate) in (int,float) and isfinite(rate) and isclose(rate,s["long_views"]/s["interactions"],abs_tol=1e-6))
    for name, size, keys in (("daily",60,{"date"}),("heatmap",168,{"weekday","hour"})):
        rows=data[name]; check(isinstance(rows,list) and 0<len(rows)<=size)
        seen=set()
        for row in rows:
            check(isinstance(row,dict) and set(row)==keys|{"interactions","long_views"})
            check(count(row["interactions"]) and count(row["long_views"]) and row["long_views"]<=row["interactions"])
            if name=="daily":
                value=row["date"]; check(isinstance(value,str) and date.fromisoformat(value).isoformat()==value)
            else:
                w,h=row["weekday"],row["hour"]; check(type(w) is int and type(h) is int and 0<=w<7 and 0<=h<24); value=(w,h)
            check(value not in seen); seen.add(value)
        check(all(sum(row[key] for row in rows)==s[key] for key in ("interactions","long_views")))
        if name=="daily": check(min(seen)==s["first_date"] and max(seen)==s["last_date"])
    a=data["action_totals"]; check(isinstance(a,dict) and set(a)==ACTIONS and all(count(v) and v<=s["interactions"] for v in a.values()) and a["long_view"]==s["long_views"])
    return data
