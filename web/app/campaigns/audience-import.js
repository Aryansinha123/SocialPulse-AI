"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { maxBytes, parseAudience, validateAudience } from "./audience.mjs";
import { audienceStore } from "./audience-store.mjs";
import Finder from "./finder";
import styles from "./audience.module.css";

function Summary({ data, prefix }) {
  const total = data.records.length;
  return <dl className={styles.metrics}>
    {[["Customers",total,"Total unique customer IDs in the uploaded audience."],
      ["Eligible",data.eligible,"Customers who might be targeted."],
      ["Excluded",total-data.eligible,"Customers who might not be targeted."],
      ["Segments",data.segments,"Number of distinct non-empty customer group labels."]].map(([label,n,description]) =>
      <div key={label}><dt>{label} <span className={styles.help}><button type="button" aria-label={"What does "+label+" mean?"} aria-describedby={prefix+"-audience-metric-"+label}>?</button><span role="tooltip" id={prefix+"-audience-metric-"+label}>{description}</span></span></dt><dd>{n.toLocaleString("en-IN")}</dd></div>)}
  </dl>;
}

export default function AudienceImport({ scope, campaign }) {
  const [saved,setSaved] = useState(null);
  const [busy,setBusy] = useState(true);
  const [file,setFile] = useState(null);
  const [map,setMap] = useState({});
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const input = useRef(null);
  const id = campaign?.id;
  useEffect(() => {
    if (!id) return;
    let active = true;
    audienceStore(scope,id).then(data => {
      if (active) { setSaved(data); setBusy(false); }
    }).catch((e) => { if (active) { setError(e.message || "Cannot load audience. Reload and try again."); setBusy(false); } });
    return () => { active = false; };
  },[scope,id]);
  const preview = useMemo(() => file && validateAudience(file,map),[file,map]);

  async function choose(csv) {
    setFile(null); setError(""); setNotice("");
    if (!csv) return;
    setBusy(true);
    try {
      if (!/\.csv$/i.test(csv.name) || csv.size > maxBytes) throw Error("Choose a CSV up to 5 MB.");
      const parsed = parseAudience(new TextDecoder("utf-8",{fatal:true}).decode(await csv.arrayBuffer()));
      setMap(parsed.mapping); setFile(parsed);
    } catch (e) { setError(e instanceof TypeError ? "Save the file as UTF-8 CSV and try again." : e.message); }
    finally { setBusy(false); }
  }
  async function commit(action) {
    if (saved && !window.confirm((action === "delete" ? "Delete" : "Replace") + " the saved audience for " + campaign.name + "?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await audienceStore(scope,id,action,saved?.version,preview);
      setSaved(result); setFile(null); input.current.value = "";
      setNotice(result ? (scope==="guest" ? "Audience saved in this browser." : "Audience saved in MongoDB.") : "Saved audience deleted.");
    } catch (e) { setError(e.message || "No changes saved. Reload and try again."); }
    finally { setBusy(false); }
  }

  return <><section id="audience" className={`work-panel ${styles.panel}`}>
    <p className="eng-kicker">Campaign data</p>
    <h2>{id ? "Audience for " + campaign.name : "Import an audience"}</h2>
    <p>Use one pseudonymous ID per customer. Mark eligible customers with 1 and exclusions with 0. Segment is optional.</p>
    <a href="/audience-template.csv" download>Download CSV template</a>
    {!id ? <p><a href="#draft">Save or select a campaign</a> to attach an audience.</p> : <>
      {saved && <div className={styles.saved}>
        <strong>Saved audience · {new Date(saved.savedAt).toLocaleString()}</strong>
        <Summary data={saved} prefix="saved"/>
        <p>{saved.eligible ? "Plan reach for up to " + saved.eligible.toLocaleString("en-IN") + " eligible customers. Keep exclusions out of targeting." : "No customers are eligible. Hold spending and review eligibility."}</p>
        <details><summary>Which decisions need more data?</summary>
          <ul><li>Use Audience Finder below with randomized history. ROI also requires costs and conversion value.</li>
          <li>Creative choices and fatigue need video impressions and engagement signals.</li>
          <li>Measured lift needs holdout assignments and outcomes for both groups.</li></ul>
        </details>
        <button disabled={busy} onClick={()=>commit("delete")}>Delete saved audience</button>
      </div>}
      <label className={styles.file}>Audience CSV - up to 5 MB and 50,000 rows
        <input ref={input} type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>choose(e.target.files[0])}/>
      </label>
      {file && <>
        <h3>Review column mapping</h3>
        <div className={styles.columns}>
          {Object.entries({customer_id:"Customer ID",eligible:"Eligible",segment:"Segment (optional)"}).map(([key,label]) =>
            <label key={key}>{label}
              <select disabled={busy} value={map[key]} onChange={e=>setMap({...map,[key]:Number(e.target.value)})}>
                <option value={-1}>{key==="segment"?"Skip":"Choose column"}</option>
                {file.headers.map((h,i)=><option key={i} value={i}>{h}</option>)}
              </select>
            </label>)}
        </div>
        {preview.error ? <div className={styles.error} role="alert">{preview.error}
          {preview.issues && <ul>{preview.issues.map(s=><li key={s}>{s}</li>)}</ul>}
        </div> : <>
          <h3>Import preview</h3>
          <Summary data={preview} prefix="preview"/>
          <div className="table-wrap"><table><caption>First {Math.min(5,preview.records.length)} rows · IDs masked</caption>
            <thead><tr><th>Customer</th><th>Eligibility</th><th>Segment</th></tr></thead>
            <tbody>{preview.records.slice(0,5).map(r=><tr key={r.customer_id}><td>•••{r.customer_id.slice(Math.max(1,r.customer_id.length-3))}</td>
              <td>{r.eligible?"Eligible":"Excluded"}</td><td>{r.segment || "—"}</td></tr>)}</tbody>
          </table></div>
          <button disabled={busy} onClick={()=>commit("save")}>{saved?"Replace saved audience":"Save audience"}</button>
        </>}
        <button disabled={busy} onClick={()=>{input.current.value="";choose(null);}}>Discard preview</button>
      </>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <p role="status">{notice || (busy && !error ? "Checking audience…" : "")}</p>
    </>}
  </section>
  <Finder saved={saved} campaign={campaign} />
  </>;
}
