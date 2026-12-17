"use client";
import { useEffect, useState } from "react";

import {CandidateSummary,candidatePath,useCandidate} from "../candidate-summary";

const format = (v) => Number(v).toFixed(3);
function errorText(body) {
  return body?.detail?.message
    || body?.detail?.map?.((entry) => entry.loc.slice(-1) + ": " + entry.msg).join("; ")
    || "Could not complete the request.";
}

export default function Page() {
  const [stats, setStats] = useState(null);
  const [benchmarkError, setBenchmarkError] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const candidate = useCandidate();
  const [comparison,setComparison] = useState(null);
  const [comparisonError,setComparisonError] = useState("");

  async function refresh() {
    try {
      const response = await fetch("/api/engagement", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw Error(errorText(data));
      setStats(data);
      setBenchmarkError("");
    } catch (e) {
      setStats(null);
      setBenchmarkError(e.message);
    }
  }
  useEffect(() => { refresh(); }, []);
  async function predict(event) {
    event.preventDefault();
    const compare = event.nativeEvent.submitter?.value === "compare" && candidate.state === "ready";
    setResult(null); setError(""); setComparison(null); setComparisonError(""); setBusy(true);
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
      if (!compare) { setResult(await live); return; }
      const [logistic,xgboost] = await Promise.allSettled([live,request(candidatePath,"kuairand_xgboost_candidate")]);
      if (logistic.status === "fulfilled") setResult(logistic.value);
      else setError(logistic.reason.message);
      if (xgboost.status === "fulfilled" && logistic.status === "fulfilled") setComparison(xgboost.value);
      else if (xgboost.status === "rejected") setComparisonError(xgboost.reason.message);
      else setComparisonError("Comparison needs both models to respond to the same request.");
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  return <main>
    <header><div className="eyebrow">AdIntel AI · KuaiRand-Pure</div><h1>Video engagement predictor</h1>
      <p>Estimate long-view probability using video duration, recommendation tab, and time of day.</p></header>
    <section aria-labelledby="prediction"><h2 id="prediction">Make a prediction</h2>
      {stats && <p className={stats.health.model_ready ? "ready" : "notice"} role="status">
        {stats.health.model_message || "Refresh after importing the two engagement JSON files."}
      </p>}
      {benchmarkError && <p className="error" role="alert">{benchmarkError}</p>}
      <form onSubmit={predict}>
        <label>Video duration (seconds)<input name="seconds" type="number" required min="0.001" max="86400" step="0.001" defaultValue="20" /></label>
        <label>Recommendation tab (0–14)<input name="tab" type="number" required min="0" max="14" step="1" defaultValue="1" /></label>
        <label>Prediction time (your browser's timezone)<input name="at" type="datetime-local" required defaultValue="2022-05-08T18:00" /></label>
        <button type="submit" value="logistic" disabled={busy}>{busy ? "Checking..." : "Predict with logistic regression"}</button>
        <button type="submit" value="compare" className="secondary" disabled={busy || candidate.state !== "ready"}>Compare both models</button>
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
    <CandidateSummary report={candidate} />
    <p><a href="/models">Model Intelligence</a>{" · "}<a href="/reports">Benchmark reports</a></p>
    <section aria-labelledby="benchmark"><h2 id="benchmark">Recorded holdout benchmark</h2>
      <p>Offline results from the earlier benchmark, not a live model check.</p>
      {stats ? <>
        <p>{stats.metrics.holdout_date} · {stats.metrics.holdout_rows.toLocaleString()} interactions</p>
        <div className="table-wrap"><table><thead><tr><th>Model</th><th>Log loss ↓</th><th>ROC-AUC ↑</th><th>Average precision ↑</th></tr></thead>
          <tbody>{[["Constant training rate", stats.metrics.reference], ["Logistic regression", stats.metrics.logistic_regression]].map(([label, row]) =>
            <tr key={label}><th scope="row">{label}</th><td>{format(row.log_loss)}</td><td>{format(row.roc_auc)}</td><td>{format(row.average_precision)}</td></tr>
          )}</tbody></table></div>
      </> : <p>Benchmark not available.</p>}
      <button className="secondary" type="button" onClick={refresh}>Refresh model status</button>
    </section>
    <p><a href="/uplift">Open the separate Criteo uplift benchmark</a></p>
    <footer>Long-view prediction is not ad click-through rate or causal uplift.</footer>
  </main>;
}

