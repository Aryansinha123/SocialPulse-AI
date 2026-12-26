"use client";

import {useEffect,useState} from "react";
import {DecisionInputError,decideSimultaneous,parseDecision} from "./campaign-decision-math.mjs";
import {parseGoal} from "./copilot.mjs";
import style from "./campaign-decision.module.css";

const number=new Intl.NumberFormat("en-IN");
const inr=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2});
const visit=new Intl.NumberFormat("en-IN",{minimumFractionDigits:1,maximumFractionDigits:1});
const money=n=>inr.format(n/100);
const defaults={budget:"",cost:"",minimum:""};
const messages={
  supported:"Model-ranked plan meets your threshold on this study",
  pilot_threshold:"Pilot suggested: the lower bound does not establish your goal",
  pilot_cap:"Budget below the tested reach requirement",
  pilot_evidence:"Decision unavailable: insufficient evidence",
  no_supported_gain:"No supported gain at your requested threshold",
};
const reason={
  supported:"The simultaneous lower bound is positive and meets your minimum.",
  pilot_threshold:"The simultaneous lower bound must be positive and meet your minimum.",
  pilot_cap:"Do not scale the result to a smaller audience. The exact measured cap costs more than your budget at your assumed reach price.",
  pilot_evidence:"There is no supported validation-selected allocation to evaluate. A pilot can be planned, but the dashboard cannot estimate its outcome or recommend a sample size.",
  no_supported_gain:"Even the pointwise interval’s upper bound does not reach your minimum, or does not establish a positive gain. This is not evidence about a live campaign.",
};

export default function CampaignDecision({campaign}) {
  const [fields,setFields]=useState(defaults);
  const [goal,setGoal]=useState("");
  const [draft,setDraft]=useState(null);
  const [issue,setIssue]=useState("");
  function review(){
    setDraft(null);setIssue("");setParsed(null);setError(null);
    try {setDraft(parseGoal(goal));} catch(e){setIssue(e.message);}
  }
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
    setDraft(null);setIssue("");
    setFields(values=>({...values,[name]:value}));
    setParsed(null);setError(null);
  }
  function submit(event){
    event.preventDefault();
    setDraft(null);setIssue("");
    apply(fields);
  }
  function apply(values){
    setFields(values);
    try{setParsed(parseDecision(values));setError(null);}
    catch(e){setParsed(null);setError(e instanceof DecisionInputError?e:{field:null,message:"Check the planning inputs."});}
  }
  const study=extended.state==="ready"?extended.data:null;
  const plan=parsed && study && decideSimultaneous(study,parsed);
  const row=plan?.row;
  const priority=study?.validation_priority;
  return <section className={`work-panel ${style.decision}`} aria-labelledby="campaign-decision-title">
    <p className="eng-kicker">Planning assistant / offline evidence</p>
    <h2 id="campaign-decision-title">Campaign Decision Assistant</h2>
    <p>Set your budget, assumed cost to reach one person once, and the minimum extra website visits that would make the plan worthwhile. Nothing is saved or spent.</p>
    {campaign.objective==="Website visits" ?
      Number.isFinite(campaign.budget) && campaign.budget>0 && <button type="button" onClick={()=>
        edit({currentTarget:{name:"budget",value:String(campaign.budget)}})}>Use editor budget ({inr.format(campaign.budget)})</button> :
      <p className="work-note">Separate website visit check only. This cannot evaluate your {campaign.objective.toLowerCase()} objective.</p>}
    {campaign.objective==="Website visits" && Number.isFinite(campaign.budget) &&
      fields.budget && Number(fields.budget)!==campaign.budget &&
      <p role="status">This check uses a different budget from the editor. Copy the editor budget above to check it again.</p>}
    <details>
      <summary>Campaign Copilot</summary>
      <p>Write three phrases separated by commas. Replace the brackets with your values.</p>
      <p>My budget is INR [amount], INR [price] per person reached, at least [count] extra website visits.</p>
      <label>Campaign goal<textarea rows={3} value={goal} onChange={e=>{
        setGoal(e.target.value);setDraft(null);setIssue("");setParsed(null);
      }}/></label>
      <button type="button" onClick={review}>Review draft</button>
      {issue && <p role="alert" className={style.error}>{issue}</p>}
      {draft && <div role="status">
        <p>Budget {money(draft.input.budget)} · Assumed reach cost {money(draft.input.cost)} per person · Minimum {draft.input.minimum} extra website visits over random targeting.</p>
        <button type="button" onClick={()=>{apply(draft.fields);setDraft(null);}}>Confirm and check plan</button>
      </div>}
    </details>
    <form onSubmit={submit} noValidate aria-describedby="decision-assumptions">
      <div className={style.form}>
        <label htmlFor="decision-budget">Budget (INR)<input type="text" inputMode="decimal" name="budget" id="decision-budget" value={fields.budget} onChange={edit} aria-invalid={error?.field==="budget"} aria-describedby={error?.field==="budget"?"decision-error":undefined}/></label>
        <label htmlFor="decision-cost">Reach cost per person (INR)<input type="text" inputMode="decimal" name="cost" id="decision-cost" value={fields.cost} onChange={edit} aria-invalid={error?.field==="cost"} aria-describedby={error?.field==="cost"?"decision-error":undefined}/></label>
        <label htmlFor="decision-minimum">Minimum extra website visits<input type="text" inputMode="numeric" name="minimum" id="decision-minimum" value={fields.minimum} onChange={edit} aria-invalid={error?.field==="minimum"} aria-describedby={error?.field==="minimum"?"decision-error":undefined}/></label>
      </div>
      <p id="decision-assumptions" className={style.meta}>Use positive INR amounts (up to two decimal places) and whole visits (zero or more). Budget arithmetic assumes your fixed reach price for both ranked and random targeting; the Criteo dataset does not supply that price.</p>
      <button type="submit">Check the plan</button>
    </form>
    {error&&<p role="alert" id="decision-error" className={style.error}>{error.message}</p>}
    {!study && <p role="status">{extended.state==="loading"?"Checking Criteo evidence…":
      "Decision unavailable. "+(extended.state==="invalid_artifact"?"The decision pair failed validation.":extended.state==="missing_artifact"?"The decision pair is missing.":"The evidence service is unavailable.")+" Check the local launcher and matching campaign-decision metrics and manifest."}</p>}
    {study && <p className={style.meta}>Corrected Criteo Uplift v2.1 · logistic T-learner · {number.format(study.test.rows)} eligible test records. Validation order: {priority.map(x=>x+"%").join(" → ")||"no supported caps"}. Only the first affordable cap in this order is checked. Other rows are exploratory. Estimates apply to this historical study only.</p>}
    <div aria-live="polite">
      {plan&&<div className={style.result} data-state={plan.state}>
        <h3>{messages[plan.state]}</h3>
        <h3>Why this plan?</h3>
        <p>Budget {money(parsed.budget)} covers {number.format(parsed.capacity)} assignments at {money(parsed.cost)} each. You require at least {parsed.minimum} extra website visits over equal-size random targeting.</p>
        <p>{plan.state==="pilot_cap" ? "Every validation-ranked allocation exceeds this budget. See the exact costs below." :
          plan.state==="pilot_evidence" ? (plan.selectedBudget ? "The first affordable cap ("+plan.selectedBudget+"%) lacks test support or a simultaneous bound. No substitution is allowed." : "No allocation passed validation support.") :
          reason[plan.state]}</p>
        <p>{plan.state==="pilot_cap" ? "Check the assumed reach price and budget. No smaller allocation was evaluated." :
          plan.state==="pilot_evidence" ? "Check the decision export and arm coverage before using this result." :
          plan.state==="supported" ? "Next step: validate ranked versus random assignment at equal reach in your own population before committing spend." :
          plan.state==="pilot_threshold" && parsed.minimum===0 ? "The evidence does not establish a positive gain. Review the pilot design below." :
          plan.state==="pilot_threshold" ? "The lower bound falls short by "+(parsed.minimum-row.simultaneous_lower95_visits).toFixed(2)+" visits. Review the pilot design below. More data may still leave the goal unsupported." :
          "Do not rely on this ranking to meet the requested goal. Reassess the strategy before budgeting."}</p>
        {row&&<>
          <p><strong>{"First affordable cap in validation order"}:</strong> {row.budget_pct}% ({number.format(row.selected)} assignments). The held-out test did not determine which cap to use.</p>
          <dl>
            <div><dt>Equal-cap cost</dt><dd>{money(plan.required)}</dd></div>
            {Number.isSafeInteger(plan.unused)?<div><dt>Unused budget</dt><dd>{money(plan.unused)}</dd></div>:
              <div><dt>Amount above budget</dt><dd>{money(plan.required-parsed.budget)}</dd></div>}
            <div><dt>Ranked vs no assignment</dt><dd>{visit.format(row.model_incremental_visits_vs_assign_none)} estimated visits</dd></div>
            <div><dt>Expected random vs no assignment</dt><dd>{visit.format(row.random_incremental_visits_vs_assign_none)} estimated visits</dd></div>
          </dl>
          <p><strong>Ranked minus random:</strong> {visit.format(row.model_minus_random_incremental_visits)} extra visits; paired pointwise 95% interval {visit.format(row.paired_delta_ci95_visits[0])} to {visit.format(row.paired_delta_ci95_visits[1])}.</p>
          {plan.simultaneous&&<p><strong>Simultaneous 95% lower bound:</strong> {row.simultaneous_lower95_visits} extra visits. This lower bound governs the recommendation; the separate pointwise interval above describes this cap.</p>}
          <p>Support: {number.format(row.treated)} treated and {number.format(row.control)} control records within the ranked selection; {number.format(row.treated_visits)} and {number.format(row.control_visits)} observed visits, respectively.</p>
        </>}
      </div>}
    </div>
    {study && <div className="table-wrap">
      <table>
        <caption>Estimated extra website visits over random targeting. Support requires at least 50 assignments and 5 visits per arm in each split.</caption>
        <thead><tr><th>Cap</th><th>Reach (assignments)</th><th>Assumed cost</th><th>Budget</th><th>Lift · pointwise 95% interval</th><th>Simultaneous 95% lower bound</th><th>Evidence</th></tr></thead>
        <tbody>{study.test.policies.map(r=>{
          const ci=r.paired_delta_ci95_visits;
          const cost=parsed && BigInt(parsed.cost)*BigInt(r.selected);
          const supported=priority.includes(r.budget_pct)&&r.support_pass;
          return <tr key={r.budget_pct}>
            <th scope="row">{r.budget_pct}%</th><td>{number.format(r.selected)}</td>
            <td>{parsed?inr.format(String(cost/100n)+"."+String(cost%100n).padStart(2,"0")):"Enter inputs"}</td>
            <td>{parsed?(r.selected<=parsed.capacity?"Affordable":"Over budget"):"Pending"}</td>
            <td>{ci?visit.format(r.model_minus_random_incremental_visits)+" ("+ci.map(x=>visit.format(x)).join(" to ")+")":"Insufficient support"}</td>
            <td>{r.simultaneous_lower95_visits??"Unavailable"}</td>
            <td>{!supported?"Insufficient support":!r.decision_eligible?"No verified positive bound":
              row===r?(plan.state==="supported"?"Supported":"Below threshold"):"Exploratory"}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    <details><summary>Design a Pilot</summary>
      <p>Predeclare website visits within a fixed follow-up window. Randomize eligible people to ad assignment or no ad and compare visit rates by assignment. To test ranking separately, compare ranked and random assignment at equal reach.</p>
      <p>Supply eligibility, baseline visit rate, minimum detectable change, allocation ratio, power, significance level, observation window, reach price and stopping rule. Pilot size and cost are unavailable without a verified power calculation.</p>
    </details>
    <section>
      <h3>Ad fatigue and engagement interference · Unavailable</h3>
      <p>KuaiRand viewing and Criteo visits come from separate populations. A frequency curve needs approved, comparable randomized exposure levels, measured repeat impressions, pre-exposure behaviour and outcomes in the same population, with a validated evaluation and uncertainty.</p>
    </section>
  </section>;
}
