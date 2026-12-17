"use client";
import { useEffect, useState } from "react";
import { defaultDraft, limits, objectives, simulate, strategies, validDraft } from "./campaign_math.mjs";
const KEY = "adintel.campaignDraft.v1";
const SAVED = "adintel.campaigns.v2";
export function campaignRecords(){try{const a=JSON.parse(localStorage.getItem(SAVED));return Array.isArray(a)?a.filter(row=>typeof row.id==="string"&&validDraft(row)):[];}catch{return [];}}
const SIMS = "adintel.simulations.v1";
export function simulations(){try{const a=JSON.parse(localStorage.getItem(SIMS));return Array.isArray(a)?a.filter(row=>row&&typeof row.name==="string"&&typeof row.savedAt==="string"&&row.assumptions):[];}catch{return [];}}
function loadDraft() { try { const value = JSON.parse(localStorage.getItem(KEY)); return validDraft(value) ? value : null; } catch { return null; } }
const money = new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", maximumFractionDigits:2});
const integer = new Intl.NumberFormat("en-IN", {maximumFractionDigits:0});
export function CampaignEditor() {
  const [draft, setDraft] = useState(defaultDraft);
  const [status, setStatus] = useState("");
  const [records, setRecords] = useState([]);
  const [id,setId] = useState("");
  const [phase,setPhase] = useState("Draft");
  const [cohorts,setCohorts] = useState({state:"loading",segments:[]});
  useEffect(()=>{
    const c=new AbortController();
    fetch("/audience-results",{cache:"no-store",signal:c.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json();})
      .then(r=>setCohorts({state:r.state,segments:r.state==="ready"?r.data.segments:[]}))
      .catch(()=>{if(!c.signal.aborted)setCohorts({state:"offline",segments:[]});});
    return ()=>c.abort();
  },[]);
  const selectedCohort=cohorts.segments.find(x=>x.segment_id===draft.audienceSegment);
  useEffect(()=>{ setRecords(campaignRecords()); const saved=loadDraft(); if(saved){setDraft(saved);setId(saved.id||"");setPhase(saved.phase||"Draft");setStatus("Saved draft loaded from this browser.");} },[]);
  const update = (key, numeric=false) => (event) => {
    setDraft((current)=>({...current,[key]:numeric ? event.target.valueAsNumber : event.target.value}));
    setStatus("Unsaved changes");
  };
  function save(event) {
    event.preventDefault();
    if (!validDraft(draft)) { setStatus("Check the campaign name, category, budget and duration."); return; }
    if(draft.audienceSegment && !selectedCohort && loadDraft()?.audienceSegment !== draft.audienceSegment &&
        !records.some(row=>row.id===id && row.audienceSegment===draft.audienceSegment)){
      setStatus("Choose a verified historical cohort or clear the selection."); return;
    }
    try {
      const now=new Date().toISOString();
      const next={...draft,id:id||crypto.randomUUID(),phase,updatedAt:now};
      const list=[...campaignRecords().filter(row=>row.id!==next.id),next];
      localStorage.setItem(SAVED,JSON.stringify(list));
      localStorage.setItem(KEY, JSON.stringify(next));
      setRecords(list);setId(next.id);setStatus("Draft saved in this browser. No campaign was launched.");
    }
    catch { setStatus("This browser blocked local storage; the draft was not saved."); }
  }
  return <section className="work-panel"><h2>Create or edit your draft</h2><p>Drafts and statuses are stored in this browser only. Nothing is sent to an ad network.</p>
    <button type="button" onClick={()=>{setId("");setDraft(defaultDraft);setPhase("Draft");setStatus("New draft");}}>New draft</button>
    {records.length>0&&<div className="table-wrap"><table><thead><tr><th>Campaign</th><th>Status</th><th>Budget</th><th>Updated</th></tr></thead><tbody>{records.map(row=>
      <tr key={row.id}><th scope="row"><button type="button" onClick={()=>{setId(row.id);setDraft(row);setPhase(row.phase);setStatus("Draft loaded for editing.");}}>{row.name}</button></th>
      <td>{row.phase}</td><td>{money.format(row.budget)}</td><td>{new Date(row.updatedAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>}
    <form onSubmit={save} className="work-form">
      <label>Campaign name<input required maxLength={80} value={draft.name} onChange={update("name")}/></label>
      <label>Product category<input required maxLength={80} value={draft.category} onChange={update("category")}/></label>
      <label>Objective<select value={draft.objective} onChange={update("objective")}>{objectives.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Strategy<select value={draft.strategy} onChange={update("strategy")}>{strategies.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Budget (INR)<input required type="number" min={1000} max={100000} value={Number.isFinite(draft.budget)?draft.budget:""} onChange={update("budget",true)}/></label>
      <label>Duration (days)<input required type="number" min={1} max={365} value={Number.isFinite(draft.duration)?draft.duration:""} onChange={update("duration",true)}/></label>
      <label>Historical cohort (optional)
        <select value={draft.audienceSegment||""} onChange={update("audienceSegment")} aria-describedby="cohort-limit">
          <option value="">No cohort selected</option>
          {draft.audienceSegment && !selectedCohort && <option value={draft.audienceSegment}>Previously selected cohort (not verified now)</option>}
          {cohorts.segments.map(x=><option key={x.segment_id} value={x.segment_id}>{x.segment_id.replace("segment-","Segment ")} • {integer.format(x.train_viewers)} historical viewers</option>)}
        </select>
      </label>
      <p id="cohort-limit">Exploratory note from KuaiRand only. It does not create a targetable audience, predict campaign lift or link to Criteo.
        {cohorts.state!=="ready" && " Verified cohort options are not currently available."}</p>
      {selectedCohort && <p role="status">May 8 returning viewers: {integer.format(selectedCohort.holdout_returning_viewers)}.
        {selectedCohort.holdout_long_view_rate!==null && " Observed long-view rate: "+(100*selectedCohort.holdout_long_view_rate).toFixed(1)+"% of their interactions."}</p>}
      <label>Workspace status<select value={phase} onChange={e=>{setPhase(e.target.value);setStatus("Unsaved changes");}}>{["Draft","Ready for review","Simulated","Archived"].map(x=><option key={x}>{x}</option>)}</select></label>
      <button type="submit">Save draft</button>
    </form>
    <p role="status">{status}</p><a className="work-action" href="/targeting">Preview targeting evidence</a>
  </section>;
}
export function Simulator() {
  const [assumptions,setAssumptions]=useState({budget:10000,cpm:150,ctr:2,improvement:30});
  const [name,setName]=useState("");
  const [savedStatus,setSavedStatus]=useState("");
  function saveScenario(){
    try {localStorage.setItem(SIMS,JSON.stringify([...simulations(),{ name:name||"Unnamed scenario", savedAt:new Date().toISOString(), assumptions }]));setSavedStatus("Scenario saved locally for Performance Analytics.");}
    catch{setSavedStatus("Could not save the scenario in this browser.");}
  }
  useEffect(()=>{ const draft=loadDraft(); if(draft){setName(draft.name);setAssumptions(v=>({...v,budget:draft.budget}));} },[]);
  const result=simulate(assumptions);
  const names={budget:"Budget (INR)",cpm:"CPM (INR)",ctr:"Baseline CTR (%)",improvement:"Assumed relative CTR improvement (%)"};
  return <div className="work-grid"><section className="work-panel"><h2>Scenario assumptions</h2>
    <p>{name ? "Budget loaded from saved draft: "+name : "No saved draft loaded; using adjustable starting assumptions."}</p>
    {Object.entries(limits).map(([key,[min,max]]) => <label className="work-slider" key={key}>{names[key]}: <output>{assumptions[key]}</output>
      <input aria-label={names[key]} type="range" min={min} max={max} step={key==="ctr"?0.1:1} value={assumptions[key]}
        onChange={e=>setAssumptions(v=>({...v,[key]:e.target.valueAsNumber}))}/></label>)}
  </section><section className="work-panel"><h2>Baseline vs scenario</h2>
    <p className="work-note">Hypothetical only. CTR improvement is your assumption, not a model estimate. This does not place ads.</p>
    <div className="table-wrap"><table><thead><tr><th scope="col">Metric</th><th scope="col">Baseline</th><th scope="col">Scenario</th></tr></thead><tbody>
      <tr><th scope="row">Impressions</th><td>{integer.format(result.impressions)}</td><td>{integer.format(result.impressions)}</td></tr>
      <tr><th scope="row">Clicks</th><td>{integer.format(result.baseClicks)}</td><td>{integer.format(result.scenarioClicks)}</td></tr>
      <tr><th scope="row">CTR</th><td>{assumptions.ctr.toFixed(1)}%</td><td>{result.scenarioCtr.toFixed(2)}%</td></tr>
      <tr><th scope="row">Cost per click</th><td>{money.format(result.baseCpc)}</td><td>{money.format(result.scenarioCpc)}</td></tr>
    </tbody></table></div>
    <p>Impressions = budget ÷ CPM × 1,000. Clicks = impressions × CTR. CPC = budget ÷ clicks.</p>
    <button type="button" onClick={saveScenario}>Save hypothetical scenario</button>
    <p role="status">{savedStatus}</p><a className="work-action" href="/analytics">View saved scenarios</a>
  </section></div>;
}

export function Performance(){
 const [rows,setRows]=useState([]);
 const [since,setSince]=useState("");
 useEffect(()=>setRows(simulations()),[]);
 return <section className="work-panel"><h2>Saved hypothetical scenarios</h2>
 <label>Saved on or after<input type="date" value={since} onChange={e=>setSince(e.target.value)}/></label>
 <p>Scenario assumptions only, not ad delivery. Clicks are estimated and conversions are not estimated.</p>
 {rows.length===0?<p>No saved scenarios. <a href="/simulator">Create one in Simulator</a>.</p>:<div className="table-wrap"><table><thead><tr><th>Scenario</th><th>Saved (UTC)</th><th>Impressions</th><th>Scenario clicks</th><th>CPC</th></tr></thead>
 <tbody>{rows.filter(row=>row.savedAt.slice(0,10)>=since).map((row,i)=>{let r;try{r=simulate(row.assumptions);}catch{return null;}return <tr key={row.savedAt+i}><th scope="row">{row.name}</th><td>{row.savedAt.slice(0,10)}</td><td>{integer.format(r.impressions)}</td><td>{integer.format(r.scenarioClicks)}</td><td>{money.format(r.scenarioCpc)}</td></tr>})}</tbody></table></div>}
 </section>;
}
