"use client";
import { useEffect, useState } from "react";
import Explanation from "../explainability/explanation";
import Workspace from "../workspace";

import {candidatePath,useCandidate} from "../candidate-summary";


function errorText(body) {
  return body?.detail?.message
    || body?.detail?.map?.((entry) => entry.loc.slice(-1) + ": " + entry.msg).join("; ")
    || "Could not complete the request.";
}

export default function Page() {
  const [stats, setStats] = useState(null);
  const [benchmarkError, setBenchmarkError] = useState("");
  const [error, setError] = useState("");
  const [inputs,setInputs]=useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const candidate = useCandidate();
  const [comparison,setComparison] = useState(null);
  const [comparisonError,setComparisonError] = useState("");

  async function refresh() {
    setRefreshing(true);
    try {
      const response = await fetch("/api/engagement", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw Error(errorText(data));
      setStats(data);
      setBenchmarkError("");
    } catch (e) {
      setStats(null);
      setBenchmarkError(e.message);
    } finally { setRefreshing(false); }
  }
  useEffect(() => { refresh(); }, []);
  async function predict(event) {
    event.preventDefault();
    const compare = event.nativeEvent.submitter?.value === "compare" && candidate.state === "ready";
    setResult(null); setError(""); setComparison(null); setComparisonError(""); setBusy(compare ? "compare" : "logistic");
    const data = new FormData(event.currentTarget);
    const body = {
      duration_ms: Math.round(Number(data.get("seconds")) * 1000),
      tab: Number(data.get("tab")),
      time_ms: new Date(data.get("at")).getTime(),
    };
    try {
      if (!Number.isFinite(body.time_ms)) throw Error("Enter a valid prediction time.");
      async function request(path, expectedModel) {
        const response = await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
        const payload = await response.json();
        if (!response.ok) throw Error(errorText(payload));
        const score = payload.long_view_probability;
        if (payload.model_name !== expectedModel || !Number.isFinite(score) || score < 0 || score > 1)
          throw Error("The response could not be verified for this model.");
        return score;
      }
      const live = request("/api/engagement","kuairand_logistic_regression");
      if (!compare) { setResult(await live); setInputs(body); return; }
      const [logistic,xgboost] = await Promise.allSettled([live,request(candidatePath,"kuairand_xgboost_candidate")]);
      if (logistic.status === "fulfilled") {setResult(logistic.value);setInputs(body);}
      else setError(logistic.reason.message);
      if (xgboost.status === "fulfilled" && logistic.status === "fulfilled") setComparison(xgboost.value);
      else if (xgboost.status === "rejected") setComparisonError(xgboost.reason.message);
      else setComparisonError("Comparison needs both models to respond to the same request.");
    } catch (e) { setError(e.message); } finally { setBusy(null); }
  }

  return <Workspace active="/predict" label="Intelligence / KuaiRand-Pure" title="Video engagement predictor" intro="Estimate long-view probability using video duration, recommendation tab, and time of day.">
    <div className="eng-report" style={{maxWidth:"none",padding:0}}>
    <section aria-labelledby="prediction"><h2 id="prediction">Make a prediction</h2>
      {stats && <p className={stats.health.model_ready ? "ready" : "notice"} role="status">
        {stats.health.model_message || "Refresh after importing the two engagement JSON files."}
      </p>}
      {benchmarkError && <p className="error" role="alert">{benchmarkError}</p>}
      <form onSubmit={predict} onChange={()=>{setResult(null);setError("");setComparison(null);setComparisonError("");}}>
        <label>Video duration (seconds)<input disabled={Boolean(busy)} name="seconds" type="number" required min="0.001" max="86400" step="0.001" /></label>
        <label>Recommendation tab (0–14)<input disabled={Boolean(busy)} name="tab" type="number" required min="0" max="14" step="1" /></label>
        <label>Prediction time (your browser's timezone)<input disabled={Boolean(busy)} name="at" type="datetime-local" required /></label>
        <button type="submit" value="logistic" className="predict-action predict-primary" disabled={Boolean(busy)} aria-busy={busy === "logistic"}>{busy === "logistic" ? "Predicting..." : "Predict with logistic regression"}</button>
        <button type="submit" value="compare" className="predict-action predict-compare" disabled={Boolean(busy) || candidate.state !== "ready"} aria-busy={busy === "compare"} aria-describedby={candidate.state !== "ready" ? "compare-availability" : undefined}>{busy === "compare" ? "Comparing models..." : "Compare both models"}</button>
        {candidate.state !== "ready" && <p id="compare-availability" className="predict-availability" role="status">{candidate.state === "loading" ? "Checking XGBoost availability..." : "XGBoost comparison is unavailable in this environment. Check logistic model status separately."}</p>}
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {comparisonError && <p className="error" role="alert">XGBoost comparison: {comparisonError}</p>}
      <div aria-live="polite">
        {result !== null && <p className="result"><strong>{(result * 100).toFixed(1)}%</strong> long-view probability · Logistic regression (live default)</p>}
        {result !== null && comparison !== null && <>
          <p className="result"><strong>{(comparison * 100).toFixed(1)}%</strong> long-view probability · XGBoost (shadow candidate)</p>
          <p>Both predictions used the same inputs. This difference does not measure model accuracy or ad uplift.</p>
        </>}
      </div>
    </section>
    {result!==null && <Explanation inputs={inputs} score={result}/>}
    <p><a href="/models">Model Intelligence</a>{" · "}<a href="/models#reports">Benchmark reports</a></p>
      <button className="predict-action predict-refresh" type="button" onClick={refresh} disabled={refreshing} aria-busy={refreshing}>{refreshing ? "Refreshing..." : "Refresh model status"}</button>
    <p><a href="/models#overview-uplift">Open the separate Criteo uplift benchmark</a></p>
    <footer>Long-view prediction is not ad click-through rate or causal uplift.</footer>
  </div>
  </Workspace>;
}

