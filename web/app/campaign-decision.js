"use client";

import {useEffect,useState} from "react";
import {DecisionInputError,decidePointwise,decideSimultaneous,parseDecision} from "./campaign-decision-math.mjs";
import style from "./campaign-decision.module.css";

const number=new Intl.NumberFormat("en-IN");
const inr=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2});
const visit=new Intl.NumberFormat("en-IN",{minimumFractionDigits:1,maximumFractionDigits:1});
const money=n=>inr.format(n/100);
const defaults={budget:"25000",cost:"10.00",minimum:"150"};
const messages={
  supported:"Model-ranked plan meets your threshold on this study",
  pilot_threshold:"Pilot suggested: the interval crosses your threshold",
  pilot_cap:"Pilot suggested: the verified recommendation cap is not affordable",
  pilot_evidence:"Pilot suggested: no comparable tested cap is available",
  no_supported_gain:"No supported gain at your requested threshold",
};
const reason={
  supported:"The paired interval’s lower bound is positive and meets your minimum.",
  pilot_threshold:"The interval includes values that do not establish a positive gain at your minimum.",
  pilot_cap:"Do not scale the result to a smaller audience. The exact measured cap costs more than your budget at your assumed reach price.",
  pilot_evidence:"There is no supported validation-selected allocation to evaluate. A pilot can be planned, but the dashboard cannot estimate its outcome or recommend a sample size.",
  no_supported_gain:"Even the interval’s upper bound does not reach your minimum, or does not establish a positive gain. This is not evidence about a live campaign.",
};

export default function CampaignDecision({study,reportState}) {
  const [fields,setFields]=useState(defaults);
  const [parsed,setParsed]=useState(null);
  const [extended,setExtended]=useState({state:"loading"});
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/criteo-campaign-decision",{cache:"no-store",signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json();})
      .then(setExtended)
      .catch(()=>{if(!controller.signal.aborted)setExtended({state:"offline"});});
    return ()=>controller.abort();
  },[]);
  const [error,setError]=useState(null);
  function edit(event){
    const {name,value}=event.currentTarget;
    setFields(values=>({...values,[name]:value}));
    setParsed(null);setError(null);
  }
  function submit(event){
    event.preventDefault();
    try{setParsed(parseDecision(fields));setError(null);}
    catch(e){setParsed(null);setError(e instanceof DecisionInputError?e:{field:null,message:"Check the planning inputs."});}
  }
  const extendedStudy=extended.state==="ready"?extended.data:null;
  const effectiveStudy=extendedStudy??study;
  const plan=parsed&&(extendedStudy?decideSimultaneous(extendedStudy,parsed):decidePointwise(study,parsed));
  const row=plan?.row;
  return <section className={`work-panel ${style.decision}`} aria-labelledby="campaign-decision-title">
    <p className="eng-kicker">Planning assistant / offline evidence</p>
    <h2 id="campaign-decision-title">Campaign Decision Assistant</h2>
    <p>Set your budget, assumed cost to reach one person once, and the minimum extra website visits that would make the plan worthwhile. Nothing is saved or spent.</p>
    <form onSubmit={submit} noValidate aria-describedby="decision-assumptions">
      <div className={style.form}>
        <label htmlFor="decision-budget">Budget (INR)<input type="text" inputMode="decimal" name="budget" id="decision-budget" value={fields.budget} maxLength={14} onChange={edit} aria-invalid={error?.field==="budget"} aria-describedby={error?.field==="budget"?"decision-error":undefined}/></label>
        <label htmlFor="decision-cost">Reach cost per person (INR)<input type="text" inputMode="decimal" name="cost" id="decision-cost" value={fields.cost} maxLength={14} onChange={edit} aria-invalid={error?.field==="cost"} aria-describedby={error?.field==="cost"?"decision-error":undefined}/></label>
        <label htmlFor="decision-minimum">Minimum extra website visits<input type="text" inputMode="numeric" name="minimum" id="decision-minimum" value={fields.minimum} maxLength={6} onChange={edit} aria-invalid={error?.field==="minimum"} aria-describedby={error?.field==="minimum"?"decision-error":undefined}/></label>
      </div>
      <p id="decision-assumptions" className={style.meta}>Use positive INR amounts (up to two decimal places) and whole visits (zero or more). Budget arithmetic assumes your fixed reach price for both ranked and random targeting; the Criteo dataset does not supply that price.</p>
      <button type="submit">Check the plan</button>
    </form>
    {error&&<p role="alert" id="decision-error" className={style.error}>{error.message}</p>}
    <div aria-live="polite">
      {plan&&<div className={style.result} data-state={plan.state}>
        <h3>{messages[plan.state]}</h3>
        <p>{plan.simultaneous && plan.state==="pilot_cap" ? "Your assumed budget does not cover any validation-ranked tested cap; no curve was extrapolated." :
          plan.simultaneous && plan.state==="pilot_evidence" ? "The selected validation-ranked cap does not have a usable simultaneous lower bound. No other cap was substituted after looking at test outcomes." :
          reason[plan.state]}</p>
        <p><strong>Budget capacity:</strong> {number.format(parsed.capacity)} people at {money(parsed.cost)} per person. Minimum worthwhile gain: {number.format(parsed.minimum)} visits over equal-size random targeting.</p>
        {row&&<>
          <p><strong>{plan.simultaneous?"First affordable cap in validation order":"Only eligible cap"}:</strong> {row.budget_pct}% ({number.format(row.selected)} assignments). The held-out test did not determine which cap to use.</p>
          <dl>
            <div><dt>Equal-cap cost</dt><dd>{money(plan.required)}</dd></div>
            {Number.isSafeInteger(plan.unused)?<div><dt>Unused budget</dt><dd>{money(plan.unused)}</dd></div>:
              <div><dt>Amount above budget</dt><dd>{money(plan.required-parsed.budget)}</dd></div>}
            <div><dt>Ranked vs no assignment</dt><dd>{visit.format(row.model_incremental_visits_vs_assign_none)} estimated visits</dd></div>
            <div><dt>Expected random vs no assignment</dt><dd>{visit.format(row.random_incremental_visits_vs_assign_none)} estimated visits</dd></div>
          </dl>
          <p><strong>Ranked minus random:</strong> {visit.format(row.model_minus_random_incremental_visits)} extra visits; paired pointwise 95% interval {visit.format(row.paired_delta_ci95_visits[0])} to {visit.format(row.paired_delta_ci95_visits[1])}.</p>
          {plan.simultaneous&&<p><strong>Simultaneous 95% lower bound:</strong> {visit.format(row.simultaneous_lower95_visits)} extra visits (family: 5%, 10%, 20%, and 40%). This lower bound governs the recommendation; the separate pointwise interval above describes this cap.</p>}
          <p>Support: {number.format(row.treated)} treated and {number.format(row.control)} control records within the ranked selection; {number.format(row.treated_visits)} and {number.format(row.control_visits)} observed visits, respectively.</p>
        </>}
        {!!plan.exploratory.length&&<details><summary>Other affordable measured caps (exploratory only)</summary>
          <ul>{plan.exploratory.map(r=><li key={r.budget_pct}>{r.budget_pct}% · {number.format(r.selected)} assignments · {money(r.selected*parsed.cost)} assumed cost. Not considered for the recommendation.</li>)}</ul>
        </details>}
      </div>}
    </div>
    <p className={style.meta}>Source: {effectiveStudy?"corrected Criteo Uplift v2.1, "+number.format(effectiveStudy.test.rows)+" held-out records, logistic T-learner versus expected random allocation.":"validated Criteo policy export "+(reportState==="loading"?"loading.":"not available.")} The pointwise interval holds the model fixed and does not generalize to your campaign, estimate individual effects, or compare multiple caps for a recommendation.</p>
    <p className={style.meta}>{extendedStudy?"Verified simultaneous-bound evidence is installed; the budget selects the first affordable cap from the validation-frozen order." :
      extended.state==="invalid_artifact"?"The simultaneous-bound export failed validation. The assistant is using only the original one-cap evidence." :
      "Budget-aware comparison across several caps needs the simultaneous-bound Colab pair. Until verified, the original one-cap rule applies."}</p>
    <details><summary>How to design a randomized pilot</summary>
      <ul><li>Define the audience, website-visit window, metric and stopping rule before running.</li>
        <li>Randomly assign comparable eligible groups to ranked or random targeting with the same cap and budget; keep exposure and assigned policy separate in the analysis.</li>
        <li>Use a pre-run power analysis based on your own expected visit rate. Report the difference and uncertainty without selecting a winner early.</li>
      </ul>
    </details>
  </section>;
}
