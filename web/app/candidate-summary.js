"use client";
import {useEffect,useState} from "react";

export const candidatePath = "/api/engagement-candidate";
const milliseconds = (value) => Number.isFinite(value) ? value.toFixed(3) + " ms" : "Not measured";

export function useCandidate() {
  const [report,setReport] = useState({state:"loading"});
  useEffect(() => {
    const controller = new AbortController();
    fetch(candidatePath,{cache:"no-store",signal:controller.signal})
      .then(response => { if (!response.ok) throw Error(); return response.json(); })
      .then(setReport)
      .catch(() => { if (!controller.signal.aborted) setReport({state:"unavailable"}); });
    return () => controller.abort();
  },[]);
  return report;
}

export function CandidateSummary({report,compact=false}) {
  const parity = report.verification?.prediction_parity;
  const benchmark = report.verification?.test_benchmark;
  const state = report.state;
  let description = "There is no verified candidate test available in this environment.";
  if (state === "loading") description = "Checking candidate availability.";
  if (state === "disabled") description = "Candidate testing is disabled in this environment.";
  if (state === "ready") description = "XGBoost is available for opt-in comparison. Default predictions still use logistic regression.";
  return <section className="work-panel" aria-labelledby="candidate-title">
    <p className="eng-kicker">Engagement / Serving experiment</p>
    <h2 id="candidate-title">XGBoost shadow candidate</h2>
    <p role="status">{description}</p>
    {state === "ready" && parity?.passed === true && Number.isInteger(parity.samples) &&
      <p>Synthetic parity: <strong>{parity.samples}/{parity.samples} passed</strong> against the Colab export. This is not an accuracy score.</p>}
    {!compact && state === "ready" && Number.isInteger(benchmark?.samples_per_model) && <div className="table-wrap">
      <table><caption>Isolated local benchmark, {benchmark.samples_per_model} requests per model. Not production latency.</caption>
        <thead><tr><th scope="col">Model</th><th scope="col">p50</th><th scope="col">p95</th></tr></thead>
        <tbody><tr><th scope="row">Logistic regression</th><td>{milliseconds(benchmark.logistic?.p50_ms)}</td><td>{milliseconds(benchmark.logistic?.p95_ms)}</td></tr>
          <tr><th scope="row">XGBoost candidate</th><td>{milliseconds(benchmark.xgboost?.p50_ms)}</td><td>{milliseconds(benchmark.xgboost?.p95_ms)}</td></tr></tbody>
      </table>
      <p>One-time XGBoost worker startup: {milliseconds(benchmark.worker_startup_ms)}. Excluded from steady-state percentiles.</p>
    </div>}
    {compact && <p><a className="overview-link" href="/predict#candidate-title">Compare predictions</a>{" · "}
      <a className="overview-link" href="/models#candidate-title">Review serving checks</a></p>}
  </section>;
}
