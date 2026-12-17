"use client";
import {useEffect,useState} from "react";
import {PolicyIntervals} from "./research-charts";
import CampaignDecision from "./campaign-decision";

const formatCount = (n) => new Intl.NumberFormat("en-IN").format(n);
const formatEstimate = new Intl.NumberFormat("en-IN",{minimumFractionDigits:1,maximumFractionDigits:1});
const signed = new Intl.NumberFormat("en-IN",{minimumFractionDigits:1,maximumFractionDigits:1,signDisplay:"exceptZero"});

export default function CriteoPolicy({showDecision=false}) {
  const [report,setReport] = useState({state:"loading"});
  const [budget,setBudget] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/criteo-targeting-policy",{cache:"no-store",signal:controller.signal})
      .then(response => {if(!response.ok)throw Error();return response.json();})
      .then(setReport)
      .catch(() => {if(!controller.signal.aborted)setReport({state:"offline"});});
    return () => controller.abort();
  },[]);
  const study = report.state==="ready" ? report.data : null;
  const options = study?.test.policies;
  const selected = options?.find(row=>row.budget_pct === (budget ?? study.highlight_budget_pct)) ?? options?.[0];
  const interval = selected?.paired_delta_ci95_visits;
  return <> {showDecision && <CampaignDecision study={study} reportState={report.state} />}
  <section className="work-panel" aria-labelledby="criteo-policy-title">
    <p className="eng-kicker">Research comparison / Criteo Uplift v2.1</p>
    <h2 id="criteo-policy-title">Ranked vs random targeting</h2>
    <p>Replay two targeting policies at the same audience size and assumed cost per assignment. This does not spend your draft budget or change its audience.</p>
    {!study ? <p role="status">{report.state==="loading" ? "Checking for verified held-out results..." : report.state==="offline" ?
      "Comparison service unavailable." : report.message || "Waiting for both verified Criteo policy JSONs from the same Colab run."}</p> :
      <>
        <label className="overview-choice">Pre-evaluated allocation
          <select value={selected.budget_pct} onChange={event=>setBudget(Number(event.target.value))}>
            {options.map(row=><option key={row.budget_pct} value={row.budget_pct}>
              {row.budget_pct}% ({formatCount(row.selected)} assignments){row.budget_pct===study.highlight_budget_pct ? " · validation highlight" : ""}
            </option>)}
          </select>
        </label>
        <PolicyIntervals rows={options} highlight={study.highlight_budget_pct} current={selected.budget_pct} />
        <div aria-live="polite">
          <p>Held-out test: {formatCount(study.test.rows)} eligible records. Each policy allocates {formatCount(selected.selected)} assignments.</p>
          <p>Support in the ranked selection: {formatCount(selected.treated)} treated, {formatCount(selected.control)} control; {formatCount(selected.treated_visits)} and {formatCount(selected.control_visits)} observed visits, respectively.</p>
          {selected.support_pass && interval ? <>
            <dl className="overview-kpis">
              <div><dt>Ranked incremental visits</dt><dd>{formatEstimate.format(selected.model_incremental_visits_vs_assign_none)}</dd><small>Versus assigning ads to nobody</small></div>
              <div><dt>Expected random incremental visits</dt><dd>{formatEstimate.format(selected.random_incremental_visits_vs_assign_none)}</dd><small>Same size, same reference</small></div>
              <div><dt>Ranked minus random</dt><dd>{signed.format(selected.model_minus_random_incremental_visits)}</dd><small>Estimated incremental visits</small></div>
            </dl>
            <p>Paired pointwise 95% interval for the difference: <strong>{signed.format(interval[0])} to {signed.format(interval[1])} visits</strong>. It holds the trained model and ranking fixed and does not adjust for comparisons across allocations.</p>
          </> : <p>Too few observed visits or assignments in at least one arm. Estimates are not shown for this allocation.</p>}
        </div>
      </>
    }
    <p className="overview-detail">Offline estimates for historical Criteo records only. No extrapolation beyond the fixed allocations, live outcomes, actual CPM, or connection to KuaiRand cohorts.</p>
  </section></>;
}
