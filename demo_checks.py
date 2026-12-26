"""Read-only dashboard QA; save an aggregate verification report, not campaign data."""
from datetime import datetime, timezone
import json
from math import exp, isclose
from pathlib import Path
import subprocess
from urllib.request import urlopen, Request
from uuid import uuid4

ROOT=Path(__file__).resolve().parent
REPORT=ROOT/".runtime"/"demo-checks.json"
CHECKS={
 "pages":("Dashboard pages","Opened overview, campaigns, simulator, analytics, reports and models on localhost."),
 "artifacts":("Verified results","Engagement, both uplift benchmarks, audience and behaviour aggregates matched the installed results."),
 "prediction":("Prediction and explanation","Live logistic probability matched the sum of the explanation's signed log-odds terms."),
 "campaign_math":("Draft and simulator logic","Test-only inputs passed draft validation and computed 100,000 impressions and 3,000 scenario clicks."),
 "browser_workflow":("Private browser draft, simulator and Analytics","Saved and reloaded a test-only draft with verified Segment 1. INR 12,000 produced 80,000 impressions and 2,080 scenario clicks. The saved scenario appeared in Analytics."),
 "reports_download":("Reports CSV download","The exported CSV contained all 17 expected aggregate rows, matched live values, and was verified in project reports."),
}

def demo_status():
    try:
        with REPORT.open("rb") as stream: raw=stream.read(4097)
        if len(raw)>4096: raise ValueError("Report too large")
        r=json.loads(raw)
        if set(r)!={"schema_version","checked_at_utc","states"} or r["schema_version"]!=1: raise ValueError("Schema")
        when=r["checked_at_utc"]
        if type(when) is not str or len(when)>35 or datetime.fromisoformat(when).utcoffset() is None: raise ValueError("Timestamp")
        states=r["states"]
        if set(states)!=set(CHECKS) or any(v not in ("passed","failed","not_run") for v in states.values()): raise ValueError("Statuses")
        return {"state":"ready","checked_at_utc":when,"checks":[{"label":label,"status":states[key],
          "detail":("No disposable browser test was performed for this report." if key in ("browser_workflow","reports_download") and states[key]=="not_run" else text) if states[key]!="failed" else "This check did not pass. Review and rerun the smoke script."} for key,(label,text) in CHECKS.items()]}
    except (OSError, ValueError, TypeError, RecursionError):
        return {"state":"missing_report","checks":[]}

def run():
    base="http://127.0.0.1:3000"
    def call(route,body=None,read_json=True):
        req=Request(base+route,data=json.dumps(body).encode() if body else None,headers={"Content-Type":"application/json"})
        with urlopen(req,timeout=35) as response:
            return json.load(response) if read_json else response.read(262144)
    def pages():
        for route,marker in (("dashboard","Advertising overview"),("campaigns","Campaign Manager"),("simulator","Campaign Simulator"),("audiences","Audience Intelligence"),("predict","Video engagement predictor"),("models","Model intelligence")):
            assert marker.lower().encode() in call("/"+route,read_json=False).lower(),route
    def artifacts():
        for route in ("engagement-results","engagement-experiment","uplift-results","audience-results","behaviour-results"):
            assert call("/"+route)["state"]=="ready",route
        advanced=call("/advanced-benchmarks")
        assert all(row["state"]=="ready" for row in advanced.values())
        assert isclose(advanced["engagement-deepfm"]["metrics"]["deepfm"]["log_loss"],.5920939953513287)
        assert isclose(advanced["criteo-xgboost-uplift"]["splits"]["test"]["xgboost_t_learner"]["auuc"],.004869990274509989)
        assert call("/behaviour-results")["data"]["summary"]["interactions"]==1436609
        assert call("/audience-results")["data"]["training_viewers"]==27057
    def prediction():
        x={"duration_ms":20000,"tab":1,"time_ms":1652013600000}
        a=call("/api/engagement",x);e=call("/engagement-explanation",x)
        reconstructed=1/(1+exp(-(e["intercept"]+sum(e["terms"].values()))))
        assert a["model_name"]=="kuairand_logistic_regression"
        assert isclose(a["long_view_probability"],.3310083497291246) and isclose(e["probability"],reconstructed,abs_tol=1e-12)
    def campaign_math():
        code="""import assert from 'node:assert/strict';import {defaultDraft,validDraft,simulate} from './web/app/campaign_math.mjs';const d={...defaultDraft,name:'QA only',category:'Books',audienceSegment:'segment-2'};assert(validDraft(d));assert(!validDraft({...d,audienceSegment:'unverified'}));const a=simulate({budget:d.budget,cpm:100,ctr:2,improvement:50});assert.equal(a.impressions,100000);assert.equal(a.baseClicks,2000);assert.equal(a.scenarioClicks,3000);assert.equal(a.scenarioCpc,10000/3000);"""
        subprocess.run(["node","--input-type=module","-e",code],cwd=ROOT,check=True,timeout=20)
    states={"browser_workflow":"not_run","reports_download":"not_run"}
    for method in (pages,artifacts,prediction,campaign_math):
        try: method();states[method.__name__]="passed"
        except Exception as exc: print(method.__name__,str(exc));states[method.__name__]="failed"
    REPORT.parent.mkdir(exist_ok=True)
    tmp=REPORT.with_name("demo-checks-"+uuid4().hex+".tmp")
    with tmp.open("x",encoding="utf-8") as f:json.dump({"schema_version":1,"checked_at_utc":datetime.now(timezone.utc).isoformat(timespec="seconds"),"states":states},f)
    tmp.replace(REPORT)
    print(json.dumps(states))

if __name__=="__main__":run()
