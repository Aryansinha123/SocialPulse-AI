"use client";
import {useEffect,useState} from "react";
import {validDraft} from "./campaign_math.mjs";
const key = "adintel.campaignDraft.v1";
export function useDraft(){
  const [draft,setDraft]=useState(undefined);
  useEffect(()=>{try{const x=JSON.parse(localStorage.getItem(key));setDraft(validDraft(x)?x:null);}catch{setDraft(null);}},[]);
  return draft;
}
export function DraftSummary(){
  const draft=useDraft();
  return <section className="work-panel"><h2>Campaign status</h2>
    <p role="status">{draft===undefined?"Checking this browser...":draft?draft.name+" is saved as a draft. Ads are not running.":"No campaign draft saved in this browser."}</p>
    <a className="work-action" href="/campaigns">Manage draft</a>
  </section>;
}
function csv(value) {
  const s=String(value??"");
  return '"' + (/^[\s]*[=+\-@]/.test(s) ? "'" : "") + s.replaceAll('"','""') + '"';
}
export function Reports(){
  const [status,setStatus]=useState("");
  async function download(){
    try {
      const [x,u]=await Promise.all(["/engagement-experiment","/uplift-results"].map(p=>fetch(p).then(r=>{if(!r.ok)throw Error();return r.json()})));
      const rows=[["track","split","model","metric","value","rows"]];
      if(x.state==="ready") for(const [model,metrics] of Object.entries(x.metrics))for(const [metric,value] of Object.entries(metrics))rows.push(["KuaiRand","holdout",model,metric,value,x.holdout_rows]);
      if(u.state==="ready") for(const [split,result] of Object.entries(u.splits))for(const model of ["logistic_t_learner","expected_random_targeting"])for(const [metric,value] of Object.entries(result[model]))rows.push(["Criteo",split,model,metric,value,result.rows]);
      if(rows.length===1){setStatus("No verified benchmark values available to export.");return;}
      const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(csv).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
      const a=document.createElement("a"); a.href=url;a.download="AdIntel-verified-model-metrics.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setStatus("Verified model summary prepared for download.");
    } catch {setStatus("Could not read the local results service.");}
  }
  return <section className="work-panel"><h2>Model performance report</h2><p>Exports only verified aggregate model metrics. KuaiRand and Criteo stay in distinct rows.</p>
    <button onClick={download}>Download benchmark CSV</button><p role="status">{status}</p>
    <p>For a PDF, open <a href="/models">Model Intelligence</a> and use Print → Save as PDF. Automated report generation is not configured.</p></section>
}
export function Settings(){
  const [enabled,setEnabled]=useState(false);
  const [notice,setNotice]=useState("");
  useEffect(()=>{try{setEnabled(localStorage.getItem("adintel.compact")==="true");}catch{}},[]);
  return <section className="work-panel"><h2>Workspace preferences</h2><label className="work-option"><input type="checkbox" checked={enabled}
    onChange={e=>{try{localStorage.setItem("adintel.compact",String(e.target.checked));setEnabled(e.target.checked);document.documentElement.classList.toggle("compact-workspace",e.target.checked);setNotice("Saved on this browser.");}catch{setNotice("Storage blocked.");}}}/> Compact sidebar spacing</label><p role="status">{notice}</p><p>No account sign-in or external ad account is connected.</p></section>;
}
export function PreferenceMount(){
  useEffect(()=>{try{document.documentElement.classList.toggle("compact-workspace",localStorage.getItem("adintel.compact")==="true");}catch{}},[]);
  return null;
}
