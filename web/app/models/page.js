"use client";
import { useEffect, useState } from "react";
import {CandidateSummary,useCandidate} from "../candidate-summary";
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
  const health = useReport("/health");
  const candidate = useCandidate();
  const x = xgb.state === "ready" ? xgb.metrics : null;
  const u = uplift.state === "ready" ? uplift.splits[split] : null;
  const lossDelta = x && x.logistic_regression.log_loss > 0
    ? ((x.logistic_regression.log_loss - x.xgboost.log_loss) / x.logistic_regression.log_loss) * 100 : null;
  return <Workspace
    active="/models"
    label="Research benchmarks"
    title="Model intelligence"
    intro="Two experiments answer different questions: how likely a video is to hold attention, and whether ad assignment changes the probability of a visit."
  >
    <CandidateSummary report={candidate} />
    <p><a className="overview-link" href="/predict#candidate-title">Try a same-input comparison</a>{" · "}<a className="overview-link" href="/reports">Open benchmark reports</a></p>
    <div className="overview-grid">
      <section className="overview-panel" aria-labelledby="overview-engagement">
        <p className="eng-kicker">01 / KuaiRand-Pure</p><h2 id="overview-engagement">Video engagement</h2>
        <p>Predict long-view behavior from pre-interaction inputs.</p>
        {x ? <>
          <dl className="overview-kpis">
            <div><dt>XGBoost log loss</dt><dd>{fmt(x.xgboost.log_loss)}</dd>
              {lossDelta !== null && <small>{fmt(Math.abs(lossDelta), 2)}% {lossDelta >= 0 ? "lower" : "higher"} vs logistic</small>}</div>
            <div><dt>XGBoost ROC-AUC</dt><dd>{fmt(x.xgboost.roc_auc)}</dd><small>Higher is better</small></div>
          </dl>
          <Choice label="Comparison metric" value={metric} onChange={setMetric}
            options={Object.fromEntries(Object.entries(metricOptions).map(([key, value]) => [key, value.title]))} />
          <div aria-live="polite">
            <Bars rows={[["XGBoost", x.xgboost[metric]], ["Logistic", x.logistic_regression[metric]], ["Constant", x.constant_training_rate[metric]]]}
              max={Math.max(1, ...Object.values(x).map((row) => row[metric]))}
              title={"Same-run " + selectedMetric.title} unit={selectedMetric.direction} digits={3} />
          </div>
          <p className="overview-detail">{count(xgb.holdout_rows)} test interactions • {xgb.holdout_day} chronological holdout</p>
        </> : <State report={xgb} />}
        <p className="overview-detail">{health.model_ready ? "Live prediction model: logistic regression" : "Live prediction readiness is not confirmed"}</p>
        <a className="overview-link" href="/engagement">View engagement analysis <span aria-hidden="true">→</span></a>
        <aside className="overview-demo"><a className="overview-link" href="/predict">Try a prediction <span aria-hidden="true">→</span></a>
          <p>Uses logistic regression to estimate long-view probability, not XGBoost.</p></aside>
      </section>
      <section className="overview-panel" aria-labelledby="overview-uplift">
        <p className="eng-kicker">02 / Corrected Criteo v2.1</p><h2 id="overview-uplift">Ad-treatment uplift</h2>
        <p>Measure incremental visits attributable to randomized ad assignment.</p>
        {u ? <>
          <Choice label="Evaluation split" value={split} onChange={setSplit}
            options={{ test: "Held-out test", validation: "Validation" }} />
          <div aria-live="polite"><dl className="overview-kpis">
            <div><dt>Logistic T-learner AUUC</dt><dd>{fmt(u.logistic_t_learner.auuc, 5)}</dd><small>Expected random: {fmt(u.expected_random_targeting.auuc, 5)}</small></div>
            <div><dt>Qini</dt><dd>{fmt(u.logistic_t_learner.qini, 5)}</dd><small>AUUC above random</small></div>
          </dl>
          {Math.min(u.logistic_t_learner.auuc,u.expected_random_targeting.auuc) >= 0 ?
          <Bars rows={[["Logistic T-learner",u.logistic_t_learner.auuc],["Expected random",u.expected_random_targeting.auuc]]}
            max={Math.max(.001,Math.ceil(Math.max(u.logistic_t_learner.auuc,u.expected_random_targeting.auuc)*1000)/1000)}
            title={splitLabel + " AUUC"} unit="Higher is better" digits={5} /> : <p>Held-out AUUC: {fmt(u.logistic_t_learner.auuc,5)} vs {fmt(u.expected_random_targeting.auuc,5)} for expected random.</p>}
          <p className="overview-detail">{count(u.rows)} examples • {splitLabel} • treatment-stratified</p></div>
        </> : <State report={uplift} />}
        <p className="overview-detail">Offline evaluation, not a live campaign result.</p>
        <a className="overview-link" href="/uplift">View uplift analysis <span aria-hidden="true">→</span></a>
      </section>
    </div>
    <section className="overview-panel">
      <h2>Next Colab comparisons</h2>
      <p>Research results only. Neither experiment changes the live logistic model or links KuaiRand to Criteo.</p>
      {[["engagement-deepfm","DeepFM and FM engagement"],["criteo-xgboost-uplift","Criteo XGBoost T-learner"]].map(([key,label])=>{
        const row=advanced[key];
        return <div key={key}><h3>{label}</h3>{row?.state==="ready" ?
          (row.metrics?<ul>{Object.entries(row.metrics).map(([name,m])=><li key={name}>{name.replaceAll("_"," ")}: log loss {fmt(m.log_loss)}, ROC-AUC {fmt(m.roc_auc)}, AP {fmt(m.average_precision)}</li>)}</ul>:
          <ul>{Object.entries(row.splits).map(([name,s])=><li key={name}>{name}: XGBoost AUUC {fmt(s.xgboost_t_learner.auuc,5)}, Qini {fmt(s.xgboost_t_learner.qini,5)} ({count(s.rows)} rows; same-run logistic AUUC {fmt(s.logistic_t_learner.auuc,5)})</li>)}</ul>) :
          <p>{row?.state==="invalid_artifact" ? "Export failed verification." : advanced.state==="offline" ? "Results service unavailable." : "Awaiting a validated Colab export."}</p>}</div>;
      })}
    </section>
    <footer className="eng-footer">Sources: verified Colab exports for KuaiRand-Pure and corrected Criteo v2.1. The datasets measure different outcomes; their scores are not directly comparable.</footer>
  </Workspace>;
}
