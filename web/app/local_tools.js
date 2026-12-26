"use client";
import {useEffect,useState} from "react";
import {validDraft} from "./campaign_math.mjs";
import {storageKey,useStorageScope} from "./auth-context";
const key = "adintel.campaignDraft.v1";
export function useDraft(){
  const scope=useStorageScope();
  const [draft,setDraft]=useState(undefined);
  useEffect(()=>{try{const x=JSON.parse(localStorage.getItem(storageKey(key,scope)));setDraft(validDraft(x)?x:null);}catch{setDraft(null);}},[]);
  return draft;
}
function csv(value) {
  if(typeof value==="number")return String(value);
  const s=String(value??"");
  return '"' + (/^[\s]*[=+\-@]/.test(s) ? "'" : "") + s.replaceAll('"','""') + '"';
}
export function Reports(){
  const [status,setStatus]=useState("");
  async function download(){
    try {
      const [x,u]=await Promise.all(["/engagement-experiment","/uplift-results"].map(p=>fetch(p,{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(()=>({state:"offline"}))));
      const rows=[["track","split","model","metric","value","rows"]];
      if(x.state==="ready") for(const [model,metrics] of Object.entries(x.metrics))for(const [metric,value] of Object.entries(metrics))rows.push(["KuaiRand","holdout",model,metric,value,x.holdout_rows]);
      if(u.state==="ready") for(const [split,result] of Object.entries(u.splits))for(const model of ["logistic_t_learner","expected_random_targeting"])for(const [metric,value] of Object.entries(result[model]))rows.push(["Criteo",split,model,metric,value,result.rows]);
      if(rows.length===1){setStatus("No verified benchmark values available to export.");return;}
      const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(csv).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
      const a=document.createElement("a"); a.href=url;a.download="AdIntel-verified-model-metrics.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setStatus("Prepared verified metrics."+ (x.state==="ready"?"":" KuaiRand unavailable.")+(u.state==="ready"?"":" Criteo unavailable."));
    } catch {setStatus("Could not read the local results service.");}
  }
  return <section className="work-panel"><h2>Model performance report</h2><p>Exports verified offline metrics from the KuaiRand-Pure XGBoost comparison and Criteo v2.1 logistic uplift run. KuaiRand and Criteo stay in distinct rows.</p>
    <button onClick={download}>Download benchmark CSV</button><p role="status">{status}</p>
    <p>For a PDF, open <a href="/models">Model Intelligence</a> and use Print → Save as PDF. Automated report generation is not configured.</p></section>
}
export function Settings(){
  const scope=useStorageScope();
  const [enabled,setEnabled]=useState(false);
  const [notice,setNotice]=useState("");
  useEffect(()=>{try{setEnabled(localStorage.getItem(storageKey("adintel.compact",scope))==="true");}catch{}},[]);
  return <section className="work-panel"><h2>Workspace preferences</h2><label className="work-option"><input type="checkbox" checked={enabled}
    onChange={e=>{try{localStorage.setItem(storageKey("adintel.compact",scope),String(e.target.checked));setEnabled(e.target.checked);document.documentElement.classList.toggle("compact-workspace",e.target.checked);setNotice("Saved on this browser.");}catch{setNotice("Storage blocked.");}}}/> Compact sidebar spacing</label><p role="status">{notice}</p><p>No external ad account is connected.</p></section>;
}
export function PreferenceMount(){
  const scope=useStorageScope();
  useEffect(()=>{try{document.documentElement.classList.toggle("compact-workspace",localStorage.getItem(storageKey("adintel.compact",scope))==="true");}catch{}},[]);
  return null;
}
