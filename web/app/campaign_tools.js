"use client";
import { useEffect, useState } from "react";
import AudienceImport from "./campaigns/audience-import";
import CampaignDecision from "./campaign-decision";
import { storageKey, useStorageScope } from "./auth-context";
import { defaultDraft, limits, objectives, simulate, strategies, validDraft } from "./campaign_math.mjs";
const KEY = "adintel.campaignDraft.v1";
const SAVED = "adintel.campaigns.v2";
const SIMS = "adintel.simulations.v1";

// Read the unfiltered collection before saving so older entries survive edits.
function storedList(key, scope) {
  const raw=localStorage.getItem(storageKey(key, scope));
  if(raw===null) return [];
  const list=JSON.parse(raw);
  if(!Array.isArray(list)) throw Error("Invalid saved collection");
  return list;
}
function campaignRecords(scope){
  try{return storedList(SAVED, scope).filter(row=>typeof row?.id==="string" && validDraft(row));}
  catch{return [];}
}
function simulations(scope){
  try{return storedList(SIMS, scope).filter(row=>typeof row?.name==="string" && typeof row.savedAt==="string" && row.assumptions);}
  catch{return [];}
}
function loadDraft(scope) { try { const value = JSON.parse(localStorage.getItem(storageKey(KEY, scope))); return validDraft(value) ? value : null; } catch { return null; } }
const money = new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", maximumFractionDigits:2});
const integer = new Intl.NumberFormat("en-IN", {maximumFractionDigits:0});
export function CampaignEditor() {
  const scope=useStorageScope();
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
  const [requested,setRequested]=useState("");
  useEffect(()=>setRequested(new URLSearchParams(location.search).get("cohort")),[]);
  const suggestion=cohorts.segments.find(x=>x.segment_id===requested);
  const selectedCohort=cohorts.segments.find(x=>x.segment_id===draft.audienceSegment);
  useEffect(()=>{ setRecords(campaignRecords(scope)); const saved=loadDraft(scope); if(saved){setDraft(saved);setId(saved.id||"");setPhase(saved.phase||"Draft");setStatus("Saved draft loaded from this browser.");} },[]);
  const update = (key, numeric=false) => (event) => {
    setDraft((current)=>({...current,[key]:numeric ? event.target.valueAsNumber : event.target.value}));
    setStatus("Unsaved changes");
  };
  function save(event) {
    event.preventDefault();
    if (!validDraft(draft)) { setStatus("Check the campaign name, category, budget and duration."); return; }
    if(draft.audienceSegment && !selectedCohort && loadDraft(scope)?.audienceSegment !== draft.audienceSegment &&
        !records.some(row=>row.id===id && row.audienceSegment===draft.audienceSegment)){
      setStatus("Choose a verified historical cohort or clear the selection."); return;
    }
    try {
      const now=new Date().toISOString();
      const next={...draft,id:id||crypto.randomUUID(),phase,updatedAt:now};
      const list=[...storedList(SAVED, scope).filter(row=>row?.id!==next.id),next];
      localStorage.setItem(storageKey(SAVED, scope),JSON.stringify(list));
      localStorage.setItem(storageKey(KEY, scope), JSON.stringify(next));
      setRecords(campaignRecords(scope));setId(next.id);setStatus("Draft saved in this browser. No campaign was launched.");
    }
    catch { setStatus("Could not complete the save. Check browser storage and existing records."); }
  }
  return <><section id="draft" className="work-panel"><h2>Create or edit your draft</h2><p>Drafts and statuses are stored in this browser only. Nothing is sent to an ad network.</p>
    <button type="button" onClick={()=>{setId("");setDraft(defaultDraft);setPhase("Draft");setStatus("New draft");}}>New draft</button>
    {records.length>0&&<div className="table-wrap"><table><thead><tr><th>Campaign</th><th>Status</th><th>Budget</th><th>Updated</th></tr></thead><tbody>{records.map(row=>
      <tr key={row.id}><th scope="row"><button type="button" onClick={()=>{setId(row.id);setDraft(row);setPhase(row.phase || "Draft");setStatus("Draft loaded for editing.");}}>{row.name}</button></th>
      <td>{row.phase}</td><td>{money.format(row.budget)}</td><td>{new Date(row.updatedAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>}
    {requested && <div className="rec-box">
      {suggestion ? <button type="button" onClick={()=>{
        setDraft(current=>({...current,audienceSegment:suggestion.segment_id}));
        setRequested("");setStatus("Cohort note added. Save to keep this change.");
      }}>Add {suggestion.segment_id} as a note to this draft</button> :
      <p>{cohorts.state==="loading"?"Checking cohort...":"Requested cohort unavailable."}</p>}
    </div>}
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
      {cohorts.state==="ready" && <div className="cohort-explanation" style={{gridColumn:"1 / -1"}}>
        {cohorts.segments.map(cohort=>{const m=cohort.training_mean_features;return m&&<p key={cohort.segment_id} style={{margin:"4px 0"}}><strong>{cohort.segment_id.replace("segment-","Segment ")}:</strong> {cohort.segment_id==="segment-1"?"Less frequent, longer viewing":cohort.segment_id==="segment-2"?"More frequent, shorter viewing":"Historical viewing pattern"} ({m.count.toFixed(1)} avg interactions, {m.active_days.toFixed(1)} active days, {m.avg_watch_seconds.toFixed(1)}s avg watch, {(100*m.long_view_rate).toFixed(1)}% long-view rate).</p>})}
      </div>}
      {selectedCohort && <p role="status">May 8 returning viewers: {integer.format(selectedCohort.holdout_returning_viewers)}.
        {selectedCohort.holdout_long_view_rate!==null && " Observed long-view rate: "+(100*selectedCohort.holdout_long_view_rate).toFixed(1)+"% of their interactions."}</p>}
      <label>Workspace status<select value={phase} onChange={e=>{setPhase(e.target.value);setStatus("Unsaved changes");}}>{["Draft","Ready for review","Simulated","Archived"].map(x=><option key={x}>{x}</option>)}</select></label>
      <button type="submit">Save draft</button>
    </form>
    <p role="status">{status}</p>
    <a className="work-action" href="#strategy">Review strategy</a>{" "}
    <a className="overview-link" href="/simulator">Simulate last saved budget</a>
  </section>
  <AudienceImport key={JSON.stringify([scope,id])} scope={scope} campaign={records.find(row=>row.id===id)} />
  <section className="work-panel" id="strategy">
    <h2>Strategy fit for {draft.objective.toLowerCase()}</h2>
    <p>Selected in the editor: <strong>{draft.strategy}</strong>. A strategy is a planning choice. No people are selected.</p>
    <div className="strategy-list">{strategies.map(strategy=>{
      const visits=draft.objective==="Website visits";
      const viewing=draft.objective==="Engagement";
      const guidance={
        Manual:"Define a baseline and a measurement window for your own test. No historical estimate exists for a custom rule.",
        "Behavior-informed":viewing?"Review KuaiRand long views to form a creative hypothesis. Confirm it in a new test.":"Viewing patterns cannot establish this objective. Use them only for creative research.",
        "Uplift-informed":visits?"Check ranked versus random targeting at equal reach using Criteo visits. Your actual campaign lift remains unknown.":"The Criteo outcome is website visits. It cannot estimate engagement or awareness."
      };
      return <article key={strategy}>
        <h3>{strategy}</h3><p>{guidance[strategy]}</p>
        <button type="button" disabled={draft.strategy===strategy} onClick={()=>{
          setDraft(current=>({...current,strategy}));setStatus("Unsaved changes");
        }}>{draft.strategy===strategy?"Selected":"Use in draft"}</button>
      </article>;
    })}</div>
    <p>{draft.objective==="Awareness"?"Awareness evidence unavailable. Define a recall or awareness measure before testing.":draft.objective==="Engagement"?
      <a href="/predict">Check a video and explain its predicted long-view probability</a>:
      <a href="#decision">Compare your visit threshold with the study</a>}</p>
    <a href="#draft">Return to draft to save</a>
  </section>
  <div id="decision"><CampaignDecision campaign={draft} key={id+"-"+draft.objective}/></div>
  </>;
}
export function Simulator() {
  const scope=useStorageScope();
  const [assumptions,setAssumptions]=useState({budget:"",cpm:"",ctr:"",improvement:""});
  const [source,setSource]=useState("");
  const [name,setName]=useState("");
  const [savedStatus,setSavedStatus]=useState("");
  const [rows,setRows]=useState([]);
  function saveScenario(){
    try {
      const next=[...storedList(SIMS, scope),{name:name||"Unnamed scenario", savedAt:new Date().toISOString(), assumptions}];
      localStorage.setItem(storageKey(SIMS, scope),JSON.stringify(next));
      setRows(simulations(scope));setSavedStatus("Scenario saved below in this browser.");
    }
    catch{setSavedStatus("Could not save the scenario in this browser.");}
  }
  useEffect(()=>{ setRows(simulations(scope)); const draft=loadDraft(scope); if(draft){setSource(draft.name);setName(draft.name);setAssumptions(v=>({...v,budget:draft.budget}));} },[]);
  let result;
  try {result=simulate(assumptions);} catch {result=null;}
  const names={budget:"Budget (INR)",cpm:"CPM (INR)",ctr:"Baseline CTR (%)",improvement:"Assumed relative CTR improvement (%)"};
  const help={
    cpm:"Cost in INR for 1,000 ad impressions.",
    ctr:"Percentage of ad impressions that receive a click.",
    improvement:"Assumed relative CTR increase; a 20% lift changes 2% CTR to 2.4%."
  };
  return <><div className="work-grid"><section className="work-panel scenario-assumptions"><h2>Scenario assumptions</h2>
    <p>{source ? "Starting budget from saved draft: "+source : "Enter your own hypothetical assumptions to calculate a scenario."}</p>
    <div className="work-slider scenario-field">
      <label htmlFor="scenario-name">Scenario name (optional)</label>
      <input id="scenario-name" type="text" maxLength={80} value={name} onChange={e=>{setName(e.target.value);setSavedStatus("");}}/>
    </div>
    {Object.entries(limits).map(([key,[min,max]]) => <div className="work-slider scenario-field" key={key}>
      <div className="scenario-field-heading">
        <label htmlFor={"scenario-"+key}>{names[key]} ({min}–{max})</label>
        {help[key]&&<span className="scenario-help">
          <button type="button" className="scenario-help-button" aria-label={"What is "+names[key]+"?"} aria-describedby={"scenario-help-"+key}>?</button>
          <span className="scenario-tooltip" id={"scenario-help-"+key} role="tooltip">{help[key]}</span>
        </span>}
      </div>
      <input id={"scenario-"+key} aria-label={names[key]} aria-describedby={help[key]?"scenario-help-"+key:undefined} type="number" required min={min} max={max} step={key==="ctr"?0.1:1} value={assumptions[key]}
        onChange={e=>{
          const value=e.target.value===""?"":e.target.valueAsNumber;
          setSavedStatus("");setAssumptions(v=>({...v,[key]:value}));
        }}/>
      </div>)}
  </section><section className="work-panel"><h2>Baseline vs scenario</h2>
    <p className="work-note">Hypothetical only. CTR improvement is your assumption, not a model estimate. This does not place ads.</p>
    {!result?<p role="status">Provide all four assumptions within the displayed ranges.</p>:<><div className="table-wrap"><table><thead><tr><th scope="col">Metric</th><th scope="col">Baseline</th><th scope="col">Scenario</th></tr></thead><tbody>
      <tr><th scope="row">Impressions</th><td>{integer.format(result.impressions)}</td><td>{integer.format(result.impressions)}</td></tr>
      <tr><th scope="row">Clicks</th><td>{integer.format(result.baseClicks)}</td><td>{integer.format(result.scenarioClicks)}</td></tr>
      <tr><th scope="row">CTR</th><td>{assumptions.ctr.toFixed(1)}%</td><td>{result.scenarioCtr.toFixed(2)}%</td></tr>
      <tr><th scope="row">Cost per click</th><td>{money.format(result.baseCpc)}</td><td>{money.format(result.scenarioCpc)}</td></tr>
    </tbody></table></div>
    <p>Impressions = budget ÷ CPM × 1,000. Clicks = impressions × CTR. CPC = budget ÷ clicks.</p>
    <button type="button" onClick={saveScenario}>Save hypothetical scenario</button>
    <p role="status">{savedStatus}</p></>}<a className="work-action" href="#saved">View saved scenarios</a>
  </section></div><Performance rows={rows}/></>;
}

function Performance({rows}) {
  const [since,setSince]=useState("");
  const visible=rows.filter(row=>row.savedAt.slice(0,10)>=since);
  return <section id="saved" className="work-panel">
    <h2>Saved hypothetical scenarios</h2>
    <label>Saved on or after (UTC) <input type="date" value={since} onChange={e=>setSince(e.target.value)}/></label>
    <p>Calculated from saved assumptions. Earlier saves may include defaults. Compare CPC across budgets and compare click counts at equal spend.</p>
    {!visible.length?<p>No saved scenarios for this period.</p>:<div className="table-wrap"><table>
      <thead><tr>{["Scenario","Saved (UTC)","Budget","CPM","Base CTR","Relative change","Impressions","Base clicks","Scenario clicks","Scenario CPC"].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{visible.map((row,i)=>{
        const a=row.assumptions;
        let r;
        try{r=simulate(a);}catch{return <tr key={i}><th>{row.name}</th><td colSpan={9}>Unavailable. Check saved assumptions.</td></tr>;}
        return <tr key={i}><th scope="row">{row.name}</th><td>{row.savedAt.slice(0,10)}</td>
          <td>{money.format(a.budget)}</td><td>{money.format(a.cpm)}</td><td>{a.ctr}%</td><td>{a.improvement}%</td>
          <td>{integer.format(r.impressions)}</td><td>{integer.format(r.baseClicks)}</td>
          <td>{integer.format(r.scenarioClicks)}</td><td>{money.format(r.scenarioCpc)}</td></tr>;
      })}</tbody>
    </table></div>}
  </section>;
}
