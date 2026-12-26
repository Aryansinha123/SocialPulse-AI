"use client";
import {useEffect,useState} from "react";
export default function DemoChecks(){
 const [report,setReport]=useState(null);
 useEffect(()=>{
  const c=new AbortController();
  fetch("/demo-checks",{cache:"no-store",signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()})
   .then(setReport).catch(()=>{if(!c.signal.aborted)setReport({state:"offline"});});
  return ()=>c.abort();
 },[]);
 return <section className="work-panel" aria-labelledby="demo-checks-title">
  <h2 id="demo-checks-title">Historical system checks</h2>
  <p>Local QA only. These checks are not model scores or live campaign outcomes.</p>
  {!report ? <p role="status">Loading last run...</p> : report.state!=="ready" ?
    <p role="status">{report.state==="offline"?"Readiness report service unavailable.":"No verified system report has been recorded yet."}</p> :
    <><p>Last checked: <time dateTime={report.checked_at_utc}>{report.checked_at_utc.replace("T"," ").replace("+00:00"," UTC")}</time></p>
    <ul>{report.checks.map(x=><li key={x.label}><strong>{x.label}: {x.status==="not_run"?"Not run":x.status==="passed"?"Passed":"Failed"}</strong><p>{x.detail}</p></li>)}</ul></>}
 </section>;
}
