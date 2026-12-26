import { budgetBoundary } from "./budget.mjs";
import { useRef } from "react";
import styles from "./guide.module.css";

const money = value => (value / 100).toLocaleString("en-IN", {style:"currency",currency:"INR"});
const number = value => value.toLocaleString("en-IN",{maximumFractionDigits:2});

// Serialize React-rendered text nodes only. No scripts, form controls or external assets.
function download(element) {
  const copy = element.cloneNode(true);
  copy.querySelectorAll("details").forEach(node=>node.open=true);
  copy.querySelectorAll("button").forEach(node=>node.remove());
  const html = `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>AdIntel AI | Campaign assessment</title>
    <style>
    body{font:16px/1.5 system-ui;color:#183252;max-width:850px;margin:4% auto;padding:0 5%;overflow-wrap:anywhere}
    small{color:#0f7167;font-weight:bold}h2{font-size:1.55rem}
    dl{display:flex;flex-wrap:wrap;gap:1rem}dl div{padding:12px;background:#edf5fc}
    dd{font-size:1.25rem;font-weight:bold;margin:0}li{margin-bottom:10px}
    h3{border-top:1px solid #cadbea;padding-top:1em;break-after:avoid}
    table{border-collapse:collapse;width:100%}td,th{padding:10px;text-align:left;border-bottom:1px solid #cadbea}
    </style><body><small>ADINTEL AI / ${new Date().toISOString()}</small>
    ${copy.innerHTML}</body></html>`;
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
  link.download="AdIntel-campaign-assessment.html";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}

function advice(state,objective) {
  if(objective==="Engagement") return [
    "Choose a long-view definition and the smallest improvement worth paying for.",
    "Randomly show comparable viewers one of two video versions at the same placement and time.",
    "Compare long-view rates and uncertainty before increasing spend."
  ];
  if(objective==="Awareness") return [
    "Define a recall question, follow-up date and spending limit.",
    "Randomly assign eligible people to an ad group or a no-ad group.",
    "Ask both groups the same question and compare recall before expanding."
  ];
  const first={
    supported:"Consider a limited test. The study clears the threshold but cannot predict your campaign.",
    pilot_cap:"Check the reach price with your provider. Do not assume a smaller allocation has the same effect.",
    pilot_threshold:"Keep the full budget on hold. Increasing it alone may leave the same allocation selected.",
    no_supported_gain:"Reconsider the strategy. Even the upper end of the selected comparison interval falls short of a positive gain meeting the goal.",
    pilot_evidence:"Resolve missing assignment coverage or uncertainty estimates before comparing plans."
  };
  return [first[state] || "Wait for verified visit evidence and check a budget, price and minimum gain.",
    "Define eligible visitors, a follow-up period and a maximum loss. Calculate sample size before funding a test.",
    "Compare ranked and random targeting at equal reach. Expand only if your own results support the minimum gain."];
}

export default function Assessment({onBudget,name,category,objective,title,plan,input,study,strategy,video,cohort}) {
  const report=useRef(null);
  const visits=objective==="Website visits";
  const row=plan?.row;
  const boundary=budgetBoundary(study,input,plan);
  const gap=row && input.minimum-row.simultaneous_lower95_visits;
  const steps=advice(plan?.state,objective);
  const ready=!visits || !!plan;
  if(!ready) return <p role="status">{title}</p>;
  return <section className={styles.assessment} aria-label="Campaign assessment">
    <div ref={report}>
      <div className={styles.verdict} aria-live="polite" data-verdict={plan?.state}>
        <small>{name.trim()||"Campaign assessment"} / {objective}</small>
        {category.trim() && <p>Category: {category} (context only)</p>}
        <h2>2. {title}</h2>
        {row && <>
          <p>You need <strong>{number(input.minimum)} extra visits</strong>. The study gives a conservative estimate of <strong>{number(row.simultaneous_lower95_visits)}</strong> at this reach.</p>
          <p><strong>{gap>0?"Shortfall: "+number(gap)+" visits.":plan.state==="supported"?"The lower bound meets your goal.":"A positive gain is unproven."}</strong> This comparison uses historical data. Your campaign may perform differently.</p>
        </>}
        {boundary?.fixed && <p><strong>Would spending more help?</strong> No change in this check. The first choice already fits your budget. A larger budget at the same price keeps the same group size and the same evidence.</p>}
        {boundary && !boundary.fixed && <>
          <p>At {money(input.cost)} each, reaching {number(boundary.reach)} people would cost {money(boundary.budget)}. That is <strong>{money(boundary.shortfall)} above your limit</strong>.</p>
          <p>{boundary.priceLimit>0?"To stay within your limit, the price would need to be "+money(boundary.priceLimit)+" per person or less. Verify that price before relying on it.":"Even the lowest supported price would exceed your budget."}</p>
        </>}
        {plan?.state==="pilot_evidence" && <p>The study lacks enough verified observations for this check. A larger budget cannot supply missing data.</p>}
        {!visits && <p>{strategy}</p>}
      </div>
      {plan && <details className={styles.reason}>
        <summary>How did we get these numbers?</summary>
        <p>{money(input.budget)} divided by {money(input.cost)} per person covers up to {number(input.capacity)} people. Your price is an assumption.</p>
        {row && <>
          <p>The first affordable group in the study order has {number(row.selected)} people ({row.budget_pct}% of the test population). The order was set before reviewing test results.</p>
          <p>{number(row.selected)} people at {money(input.cost)} each would cost {money(plan.required)}, leaving {money(plan.unused)} unused.</p>
          <p>Criteo estimated {number(row.model_minus_random_incremental_visits)} extra visits from ranking people instead of choosing randomly. Because the estimate is uncertain, we compare your goal with the lower end of the evidence, {number(row.simultaneous_lower95_visits)} visits.</p>
          <p>This 95% lower bound accounts for all tested group sizes. We require a positive bound that reaches your minimum. Fractions come from statistical estimates. The check uses unrounded numbers.</p>
        </>}
      </details>}
      <h2>3. What to do next</h2>
      <p className={styles.next}>{steps[0]}</p>
      {boundary && !boundary.fixed && boundary.budget<=100000000000 &&
        <button type="button" onClick={()=>onBudget((boundary.budget/100).toFixed(2))}>Try {money(boundary.budget)} as a hypothetical limit</button>}
      <details><summary>Plan a small test</summary><ol>{steps.slice(1).map(step=><li key={step}>{step}</li>)}</ol></details>
      <details><summary>Compare three strategies</summary>
        <div className={styles.columns}>
          <div>
            <h3>Compare your options</h3>
            <table><tbody>
              <tr><th scope="row">Manual</th><td>Keep control of the spending limit. A custom audience has no measured lift here.</td></tr>
              <tr><th scope="row">Viewing habits</th><td>{objective==="Engagement"?"Use a viewing pattern to choose a creative test.":"Useful for video ideas only. Viewing cannot establish this goal."}</td></tr>
              <tr><th scope="row">Ranked targeting</th><td>{!visits?"Only website visits were measured.":plan?.state==="supported"?"Candidate for an equal-reach test.":"Hold off on rollout. The check does not support it."}</td></tr>
            </tbody></table>
          </div>

        </div>
      </details>
      <details><summary>Video and audience evidence</summary>
        <p>{video||"No video estimate included."}</p>
        <p>{cohort?cohort.segment_id.replace("segment-","Segment ")+": "+number(cohort.holdout_long_view_rate*100)+"% of interactions were long views among "+number(cohort.holdout_returning_viewers)+" returning viewers.":"Historical cohort details unavailable."}</p>
        <p>KuaiRand viewing patterns do not identify Criteo visitors. Additional customers, optimal spend and campaign-specific returns are unknown. No ads have been placed.</p>
      </details>
    </div>
    {ready && <div className={styles.export}>
      <button type="button" disabled={video==="Checking video estimate..."} onClick={()=>download(report.current)}>Download assessment</button>
      <span>Standalone HTML with the current inputs and evidence. Open it to print or save as PDF.</span>
    </div>}
  </section>;
}
