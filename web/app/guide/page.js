"use client";
import { useEffect, useState } from "react";
import Assessment from "./assessment";
import Workspace from "../workspace";
import { useDraft } from "../local_tools";
import { objectives } from "../campaign_math.mjs";
import { parseDecision, decideSimultaneous } from "../campaign-decision-math.mjs";
import styles from "./guide.module.css";

const money = paise => (paise/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const count = n => n.toLocaleString("en-IN");
const percent = n => (100*n).toFixed(1)+"%";

function useEvidence(path) {
  const [data,setData] = useState(undefined);
  useEffect(()=>{
    const controller = new AbortController();
    fetch(path,{cache:"no-store",signal:controller.signal})
      .then(r=>r.ok?r.json():null)
      .then(r=>setData(r?.state==="ready"?r.data:null))
      .catch(()=>{if(!controller.signal.aborted) setData(null);});
    return ()=>controller.abort();
  },[path]);
  return data;
}

function Answer({question,source,children,href,action}) {
  return <article>
    <details name="advisor-questions"><summary>{question}</summary>
    <small>{source}</small>
    {children}
    <a href={href}>{action} <span aria-hidden="true">&rarr;</span></a>
    </details>
  </article>;
}

function Watch({answer,setAnswer}) {
  const [busy,setBusy]=useState(false);
  async function predict(event) {
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    setBusy(true);
    setAnswer("Checking video estimate...");
    try {
      const r=await fetch("/api/engagement",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({duration_ms:Math.round(Number(data.get("seconds"))*1000),
          tab:Number(data.get("tab")),time_ms:new Date(data.get("time")).getTime()})});
      const result=await r.json();
      const p=result.long_view_probability;
      if(!r.ok || result.model_name!=="kuairand_logistic_regression" || !Number.isFinite(p) || p<0 || p>1) throw Error();
      setAnswer(data.get("seconds")+" seconds, feed "+data.get("tab")+", "+new Date(data.get("time")).toISOString()+" / "+percent(p)+" estimated chance of a long view in this KuaiRand context. The model cannot see your video or measure ad response.");
    } catch {setAnswer("Prediction unavailable. Check the inputs and installed model.");}
    finally {setBusy(false);}
  }
  return <Answer source="KuaiRand / Video" question="Will people watch my video?" href="/predict" action="Explore the model and its inputs">
    <p>Estimate viewing from length, placement and time. A tab is a KuaiRand feed identifier. If you do not know it, skip this estimate.</p>
    <details><summary>Estimate a long view</summary>
      <form onSubmit={predict} onChange={()=>setAnswer("")}>
        <label>Seconds<input name="seconds" type="number" min="0.001" max="86400" step="0.001" required disabled={busy}/></label>
        <label>Feed tab (0-14)<input name="tab" type="number" min="0" max="14" required disabled={busy}/></label>
        <label>Viewing time (your local time)<input name="time" type="datetime-local" required disabled={busy}/></label>
        <button disabled={busy}>{busy?"Checking...":"Estimate viewing"}</button>
      </form>
      <p role="status">{answer}</p>
    </details>
  </Answer>;
}

const outcomes={
  supported:"The study supports testing ranked targeting",
  pilot_threshold:"Your visit goal is still uncertain",
  pilot_cap:"The tested reach exceeds this budget",
  pilot_evidence:"Insufficient evidence for a comparison",
  no_supported_gain:"The study does not support this goal"
};

function Guide({draft}) {
  const study=useEvidence("/criteo-campaign-decision");
  const audience=useEvidence("/audience-results");
  const [objective,setObjective]=useState(draft?.objective || objectives[0]);
  const [fields,setFields]=useState({budget:String(draft?.budget??""),cost:"",minimum:""});
  const [video,setVideo]=useState("");
  const [name,setName]=useState(draft?.name||"");
  const [category,setCategory]=useState(draft?.category||"");
  const [input,setInput]=useState(null);
  const [error,setError]=useState("");
  const visits=objective==="Website visits";
  const engagement=objective==="Engagement";
  const plan=visits && study && input ? decideSimultaneous(study,input) : null;
  const row=plan?.row;
  const supported=plan?.state==="supported";
  const cohorts=(audience?.segments??[]).filter(s=>s.holdout_returning_viewers>0 && Number.isFinite(s.holdout_long_view_rate));
  const selected=cohorts.find(s=>s.segment_id===draft?.audienceSegment);
  const cohort=selected || cohorts.slice().sort((a,b)=>b.holdout_long_view_rate-a.holdout_long_view_rate)[0];
  const unavailable=study===undefined?"Checking visit evidence...":!study?"Visit evidence unavailable":"Enter your assumptions to check a visit goal";
  const title=visits ? (outcomes[plan?.state] || unavailable) :
    engagement?"Test how long viewers watch":"Measure awareness directly";
  const strategy=engagement?"Compare two creative versions with a consistent long-view definition. Keep placement and timing comparable.":
    !visits?"Compare recall in randomly assigned ad and no-ad groups. Neither available dataset measures awareness.":
    supported?"Test model-ranked targeting against random targeting at equal reach. Confirm the result locally before increasing spend.":
    "Use equal-size random targeting as a comparison. There is no verified reason here to commit your budget to ranked targeting yet.";
  function reset(){setInput(null);setError("");}
  function check(e){
    e.preventDefault();
    try {setInput(parseDecision(fields));setError("");}
    catch(err){setInput(null);setError(err.message);}
  }
  return <div className={styles.guide}>
    <section className={styles.brief}>
      <small>{draft?"Last saved draft / "+draft.name:"New planning session"}</small>
      <h2>1. Set your goal</h2>
      <p>Try different amounts here without changing your saved draft.</p>
      <form onSubmit={check}>
        <label>Goal<select value={objective} onChange={e=>{reset();setObjective(e.target.value);}}>
          {objectives.map(o=><option key={o}>{o}</option>)}
        </select></label>
        {visits && <>

          {Object.entries({budget:"Spending limit (INR)",cost:"Cost to reach one person (INR)",minimum:"Minimum extra visits"}).map(([key,label])=>
            <label key={key}>{label}<input name={key} inputMode={key==="minimum"?"numeric":"decimal"} value={fields[key]}
              onChange={e=>{reset();setFields({...fields,[key]:e.target.value});}}/></label>)}
          <button disabled={!study}>Check my plan</button>
        </>}
      </form>
      <details><summary>Optional report details</summary>
        <div className={styles.columns}>
        <label>Campaign name<input maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
        <label>Business category<input maxLength={80} value={category} onChange={e=>setCategory(e.target.value)}/></label>
        </div>
        <p>These labels do not affect your result.</p>
      </details>
      {visits && <p>Use your own price estimate. Extra visits means how many more visits you need compared with showing ads to the same number of people chosen at random.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
    <Assessment onBudget={budget=>{const updated={...fields,budget};setFields(updated);setInput(parseDecision(updated));}} {...{name,category,objective,title,plan,input,study,strategy,video,cohort}}/>
    <h2>Explore a question</h2>
    <div className={styles.answers}>
      <Watch answer={video} setAnswer={setVideo}/>
      <Answer source="KuaiRand / Historical viewers" question="Which audience should I investigate?"
        href={cohort?"/campaigns?cohort="+encodeURIComponent(cohort.segment_id):"/audiences"} action={cohort?"Review as a campaign note":"Check audience evidence"}>
        {cohort?<p>{selected?"Your saved cohort":"Highest observed long-view rate among measured groups"} / {cohort.segment_id.replace("segment-","Segment ")}. Long views accounted for {percent(cohort.holdout_long_view_rate)} of interactions from {count(cohort.holdout_returning_viewers)} returning viewers.</p>:
          <p>{audience===undefined?"Checking cohorts...":"Comparable cohort evidence unavailable."}</p>}
        <p>Investigate viewing habits for creative ideas. These viewers cannot be matched to your customers or the visit study.</p>
      </Answer>
      <Answer source="Strategy" question="Which advertising strategy should I choose?" href="/campaigns#strategy" action="Compare strategies">
        {draft && <p>Saved approach: {draft.strategy}.</p>}<p>{strategy}</p>
      </Answer>
      <Answer source="Budget" question="How much should I spend?" href="/simulator" action="Compare hypothetical costs">
        {row?<p>The tested reach would cost {money(plan.required)} at your price, leaving {money(plan.unused)}. This is a cost comparison, not an optimal spend.</p>:
          <p>{visits && plan?.state==="pilot_cap"?"No tested option fits. Avoid scaling down the study estimate.":"An optimal spend is unavailable. Compare costs under your own assumptions before setting a limit."}</p>}
      </Answer>
      <Answer source="Conversion planning" question="How many additional customers will I get?" href="/campaigns#finder" action="Open Audience Finder">
        <p>A visit does not establish a purchase. Track first purchases over a fixed period in comparable randomized groups to measure additional customers.</p>
      </Answer>
      <Answer source="Reasoning" question="Why this recommendation?" href={visits?"/campaigns#decision":"/audiences"} action="Review the evidence">
        <p>{!visits?"The available studies measure viewing or visits. Neither identifies how your particular creative changes behaviour.":
          row?"The first affordable option in the preselected order was "+row.budget_pct+"% reach. Its lower bound must be positive and meet your goal. "+(supported?"Both conditions passed.":"At least one condition failed."):
          plan?"The study requires a tested, affordable reach with enough observations and a verified lower bound.":"A visit comparison requires a budget, a price per person and a minimum gain."}</p>
      </Answer>
      <Answer source="Evidence limits" question="How reliable is this recommendation?" href="/models" action="Inspect model results">
        <p>{row?"The 95% lower bound accounts for multiple reach options. The ranked group included "+count(row.treated)+" ad assignments and "+count(row.control)+" controls. This cannot guarantee results for your business.":
          "Campaign-specific reliability is unavailable. Historical model scores cannot tell us the chance your campaign will succeed."}</p>
      </Answer>
      <Answer source="Risk control" question="What if the campaign is too risky?" href={visits?"/campaigns#decision":"/campaigns"} action="Review the plan">
        <p>{plan?.state==="pilot_threshold" && input.minimum>0?"The lower bound falls short by "+(input.minimum-row.simultaneous_lower95_visits).toFixed(2)+" visits. ":""}
          {visits?"Hold off on full spend. Set a loss limit and a fixed follow-up window before a randomized equal-reach test. Pilot size and cost require a power calculation.":"Start with a controlled test. Set a spending limit and a minimum improvement before reviewing results."}</p>
      </Answer>
    </div>
  </div>;
}

export default function Page(){
  const draft=useDraft();
  return <Workspace active="/guide" label="Decision support" title="Campaign advisor"
    intro="Check your goal, understand the evidence and decide what to test next.">
    {draft===undefined?<p>Reading saved draft...</p>:<Guide draft={draft}/>}
  </Workspace>;
}
