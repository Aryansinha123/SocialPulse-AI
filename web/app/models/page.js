"use client";
import { useEffect, useState } from "react";
import {CandidateSummary,useCandidate} from "../candidate-summary";
import { Reports } from "../local_tools";
import DemoChecks from "../demo-checks";
import Workspace from "../workspace";

const fmt = (x, digits=3) => x.toFixed(digits);
const count = (x) => x.toLocaleString("en-US");
function useReport(path) {
  const [report, setReport] = useState({ state: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    fetch(path, { cache: "no-store", signal: controller.signal })
      .then((response) => { if (!response.ok) throw Error(); return response.json(); })
      .then(setReport).catch(() => { if (!controller.signal.aborted) setReport({ state: "offline" }); });
    return () => controller.abort();
  }, [path]);
  return report;
}
function State({ report }) {
  return <p className="overview-state" role="status">{
    report.state === "loading" ? "Checking results..." :
    report.state === "offline" ? "The results service could not be reached." :
    report.message || "No verified export has been imported."
  }</p>;
}
const metricOptions = {
  log_loss: { title: "Log loss", direction: "Lower is better" },
  roc_auc: { title: "ROC-AUC", direction: "Higher is better" },
  average_precision: { title: "Average precision", direction: "Higher is better" },
};
function Choice({ label, value, onChange, options }) {
  return <label className="overview-choice">{label}
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}
function Bars({ rows, max, title, unit, digits }) {
  return <figure className="overview-chart">
    <figcaption>{title} <small>{unit}</small></figcaption>
    <ul>{rows.map(([label, value], i) => <li key={label}>
      <span>{label}</span><strong>{fmt(value, digits)}</strong>
      <div className="overview-track" aria-hidden="true"><div className={i ? "reference" : ""} style={{width: (Math.max(0, value) / max * 100) + "%"}} /></div>
    </li>)}</ul>
    <div className="overview-axis" aria-hidden="true"><span>0</span><span>{fmt(max, digits)}</span></div>
  </figure>;
}
export default function Overview() {
  const [metric, setMetric] = useState("log_loss");
  const [split, setSplit] = useState("test");
  const selectedMetric = metricOptions[metric];
  const splitLabel = split === "test" ? "Held-out test" : "Validation";
  const advanced = useReport("/advanced-benchmarks");
  const xgb = useReport("/engagement-experiment");
  const uplift = useReport("/uplift-results");
  const baseline = useReport("/api/engagement").metrics;
  const serving = useReport("/engagement-results");
  const health = useReport("/health");
  const candidate = useCandidate();
  const x = xgb.state === "ready" ? xgb.metrics : null;
  const u = uplift.state === "ready" ? uplift.splits[split] : null;
  const lossDelta = x && x.logistic_regression.log_loss > 0
    ? ((x.logistic_regression.log_loss - x.xgboost.log_loss) / x.logistic_regression.log_loss) * 100 : null;
  const deep=advanced["engagement-deepfm"];
  const boosted=advanced["criteo-xgboost-uplift"];
  const rank=boosted?.state==="ready"?boosted.splits[split]:null;
  const scores=[
    ...(x?[["XGBoost",x.xgboost],["Logistic",x.logistic_regression],["Constant",x.constant_training_rate]]:[]),
    ...(deep?.state==="ready"?[["FM",deep.metrics.fm],["DeepFM",deep.metrics.deepfm]]:[])
  ].sort((a,b)=>(metric==="log_loss"?1:-1)*(a[1][metric]-b[1][metric]));
  const visitScores=[
    ...(u?[["Logistic T-learner",u.logistic_t_learner],["Expected random",u.expected_random_targeting]]:[]),
    ...(rank?[["XGBoost T-learner",rank.xgboost_t_learner]]:[])
  ].sort((a,b)=>b[1].qini-a[1].qini);
  return <Workspace
    active="/models"
    label="Research benchmarks"
    title="Model intelligence"
    intro="Two experiments answer different questions: how likely a video is to hold attention, and whether ad assignment changes the probability of a visit."
  >
    <nav className="flow-links" aria-label="Evidence sections">
      <a href="#overview-engagement">Engagement</a><a href="#overview-uplift">Visit uplift</a>
      <a href="#reports">Export CSV</a><a href="#candidate-title">Serving checks</a>
    </nav>
    <div className="overview-grid">
      <section className="overview-panel" aria-labelledby="overview-engagement">
        <p className="eng-kicker">01 / KuaiRand-Pure</p><h2 id="overview-engagement">Video engagement</h2>
        <p>Predict long-view behavior from pre-interaction inputs.</p>
        {x && <>
          <dl className="overview-kpis">
            <div><dt>XGBoost log loss</dt><dd>{fmt(x.xgboost.log_loss)}</dd>
              {lossDelta !== null && <small>{fmt(Math.abs(lossDelta), 2)}% {lossDelta >= 0 ? "lower" : "higher"} vs logistic</small>}</div>
            <div><dt>XGBoost ROC-AUC</dt><dd>{fmt(x.xgboost.roc_auc)}</dd><small>Higher is better</small></div>
          </dl>
        </>}
        {!x && <State report={xgb}/>}
        {deep?.state!=="ready" && <p>FM and DeepFM unavailable.</p>}
        {scores.length>0 && <>
          <Choice label="Comparison metric" value={metric} onChange={setMetric}
            options={Object.fromEntries(Object.entries(metricOptions).map(([key, value]) => [key, value.title]))} />
          <div aria-live="polite">
            <Bars rows={scores.map(([name,row])=>[name,row[metric]])}
              max={Math.max(1,...scores.map(([,row])=>row[metric]))}
              title={selectedMetric.title} unit={selectedMetric.direction} digits={6}/>
          </div>
          <p className="overview-detail">FM and DeepFM use a separate run. Logistic and constant here belong to the XGBoost comparison.</p>
          {x && <p>{count(xgb.holdout_rows)} test interactions on {xgb.holdout_day}</p>}
        </>}
        <p className="overview-detail">{health.model_ready ? "Live prediction model: logistic regression" : "Live prediction readiness is not confirmed"}</p>
        <a className="overview-link" href="#serving">Review serving model <span aria-hidden="true">→</span></a>
        <aside className="overview-demo"><a className="overview-link" href="/predict">Try a prediction <span aria-hidden="true">→</span></a>
          <p>Logistic regression is the default. Compare XGBoost when available.</p></aside>
      </section>
      <section className="overview-panel" aria-labelledby="overview-uplift">
        <p className="eng-kicker">02 / Corrected Criteo v2.1</p><h2 id="overview-uplift">Ad-treatment uplift</h2>
        <p>Measure incremental visits attributable to randomized ad assignment.</p>
        <Choice label="Evaluation split" value={split} onChange={setSplit}
          options={{ test: "Held-out test", validation: "Validation" }} />
        {!u && <State report={uplift}/>}
        {!rank && <p>XGBoost uplift unavailable.</p>}
        {visitScores.length>0 && <>
          <div className="table-wrap"><table>
            <caption>{splitLabel} / {count(u?.rows ?? rank.rows)} records</caption>
            <thead><tr><th>Method</th><th>AUUC</th><th>Qini</th></tr></thead>
            <tbody>{visitScores.map(([name,row])=><tr key={name}><th>{name}</th><td>{fmt(row.auuc,6)}</td><td>{fmt(row.qini,6)}</td></tr>)}</tbody>
          </table></div>
          {visitScores.every(([,row])=>row.auuc>=0) && <Bars rows={visitScores.map(([name,row])=>[name,row.auuc])}
            max={Math.max(.001,...visitScores.map(([,row])=>row.auuc))} title="AUUC" unit="Higher is better" digits={6}/>}
          <p>AUUC measures area under the propensity-weighted uplift curve. Qini subtracts expected random AUUC. These are ranking scores, not visit counts.</p>
          {rank && <p>XGBoost uses a separate run with logistic AUUC {fmt(rank.logistic_t_learner.auuc,6)}.</p>}
        </>}
        <a className="overview-link" href="/campaigns#decision">Check a visit goal at equal reach</a>
      </section>
    </div>
    <section id="serving" className="work-panel">
      <h2>KuaiRand serving evaluation</h2>
      {serving.state==="ready"?<>
        <p>Separate logistic run. {count(serving.sampled_train_rows)} training interactions and {count(serving.holdout_rows)} held out on {serving.holdout_day}.</p>
        <div className="table-wrap"><table><thead><tr><th>Metric</th><th>Logistic</th><th>Constant</th></tr></thead>
          <tbody>{Object.entries(metricOptions).map(([key,m])=><tr key={key}><th>{m.title}</th>
            <td>{fmt(serving.metrics.logistic_regression[key],6)}</td><td>{fmt(serving.metrics.constant_training_rate[key],6)}</td></tr>)}</tbody>
        </table></div>
      </>:<State report={serving}/>}
    </section>
    <details className="work-panel">
      <summary>Earlier KuaiRand baseline</summary>
      {baseline?.dataset==="KuaiRand-Pure" && baseline.target==="long_view" && Number.isInteger(baseline.holdout_rows) &&
        [baseline.reference,baseline.logistic_regression].every(row=>Object.keys(metricOptions).every(key=>Number.isFinite(row?.[key]))) ? <>
        <p>Recorded separately from the serving model on {baseline.holdout_date} with {count(baseline.holdout_rows)} interactions.</p>
        <div className="table-wrap"><table><thead><tr><th>Metric</th><th>Logistic</th><th>Constant</th></tr></thead>
          <tbody>{Object.entries(metricOptions).map(([key,m])=><tr key={key}><th>{m.title}</th>
            <td>{fmt(baseline.logistic_regression[key],6)}</td><td>{fmt(baseline.reference[key],6)}</td></tr>)}</tbody>
        </table></div>
      </>:<p>Earlier benchmark unavailable.</p>}
    </details>
    <div id="reports"><Reports /></div>
    <CandidateSummary report={candidate} />
    <DemoChecks />
  </Workspace>;
}
