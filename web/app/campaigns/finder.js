"use client";
import {useState} from "react";
import {historyGroups,scoreAudience} from "./finder.mjs";
import {maxBytes} from "./audience.mjs";
import study from "./conversion-benchmark.json";
import styles from "./audience.module.css";

const num = n=>n.toLocaleString("en-IN",{maximumFractionDigits:2});
const rate = n=>num(100*n)+"%";

function Results({plan}) {
  const [filter,setFilter]=useState("All");
  const [page,setPage]=useState(0);
  const rows=plan.rows.filter(r=>filter==="All" || r.action===filter);
  return <div aria-live="polite">
    <h3>{plan.totals.Target ? "Target "+num(plan.totals.Target)+" eligible customers" : "No supported target group"}</h3>
    <p>{plan.totals.Target ? "If past rates carry over, targeting these segments could add about "+num(plan.extra)+" conversions versus no ads (estimated range "+num(plan.lower)+" to "+num(plan.upper)+"). Check costs before spending." : "Review the evidence below before committing spend."}</p>
    <dl className={styles.metrics}>{Object.entries(plan.totals).map(([k,v])=>
      <div key={k}><dt>{k}</dt><dd>{num(v)}</dd></div>)}</dl>
    <p>{num(plan.excluded)} ineligible customers excluded before analysis. Group labels describe estimates, not individual outcomes.</p>
    <label>Show decisions<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>
      {["All",...Object.keys(plan.totals)].map(k=><option key={k}>{k}</option>)}
    </select></label>
    {rows.length===0 && <p>No segments in this group.</p>}
    {rows.slice(page*10,page*10+10).map(r=><article className={styles.finding} key={r.segment} data-action={r.action}>
      <strong>{r.action} · {r.segment || "Unlabelled"} ({num(r.count)})</strong>
      <p>{r.group} · {r.reason}</p>
      {r.delta!==undefined && <p>Ad {rate(r.withAd)} · Holdout {rate(r.without)} · Lift {num(100*r.delta)} percentage points (95% simultaneous range {num(100*r.low)} to {num(100*r.high)})</p>}
      {r.arms && <small>Converted / assigned · Ad {r.arms[1].y}/{r.arms[1].n} · Holdout {r.arms[0].y}/{r.arms[0].n}</small>}
    </article>)}
    {rows.length>10 && <><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
      {page+1} / {Math.ceil(rows.length/10)} <button disabled={(page+1)*10>=rows.length} onClick={()=>setPage(page+1)}>Next</button></>}
  </div>;
}

function History({saved}) {
  const [plan,setPlan]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function analyse(event) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    setBusy(true);setError("");setPlan(null);
    try {
      const file=form.get("history");
      if (!/\.csv$/i.test(file.name) || file.size>maxBytes) throw Error("Choose a CSV up to 5 MB.");
      const history=historyGroups(new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()),Number(form.get("days")));
      setPlan({...scoreAudience(saved.records,history),experiment:history.experiment,size:history.size,days:history.days});
    } catch(e) {setError(e instanceof TypeError ? "Use a UTF-8 CSV." : e.message);}
    finally {setBusy(false);}
  }
  return <>
    <p>Use one completed randomized experiment with the same conversion event, offer and segment definitions. Segment names must match exactly. History stays in this tab until you leave or reload.</p>
    <a href="/history-template.csv" download>Download history template</a> · Example rows show the format only.
    <form onSubmit={analyse} onChange={()=>{setPlan(null);setError("");}}>
      <label className={styles.file}>History CSV · 50,000 assignments maximum
        <input disabled={busy} required name="history" type="file" accept=".csv,text/csv"/>
      </label>
      <label>Conversion window in days<input name="days" disabled={busy} required type="number" min="1" max="365" placeholder="e.g. 14"/></label>
      <label className={styles.confirm}><input required disabled={busy} type="checkbox"/>
        I confirm random assignment within segments defined before the test. Treatment 1 means assigned ads and 0 means holdout. All outcomes are complete for this window, including non-converters.</label>
      <button disabled={busy}>{busy?"Checking history…":"Find my audience"}</button>
    </form>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {plan && <><p>Experiment {plan.experiment} · {num(plan.size)} people · {plan.days} days</p><Results plan={plan}/></>}
    <details><summary>How decisions are made</summary>
      <p>We compare the share converted in each arm. At least 50 people per arm are required in each segment. Conservative 95% intervals account for checking multiple segments. They assume independent people and exclude future market changes.</p>
      <p>Positive intervals suggest persuadables. Negative intervals trigger do not disturb. For intervals crossing zero within ±3 percentage points, a holdout rate confidently above 50% suggests sure things and below 10% suggests lost causes. Otherwise wait for evidence.</p>
    </details>
  </>;
}

export default function Finder({saved,campaign}) {
  return <section id="finder" className={`work-panel ${styles.panel}`}>
    <p className="eng-kicker">Conversion planning</p>
    <h2>Audience Finder</h2>
    {saved?.records.some(r=>r.eligible===1 && r.segment) ? <>
      <p>Saved audience · {campaign.name} · Conversion analysis is separate from the draft objective ({campaign.objective}).</p>
      <History key={saved.version} saved={saved}/>
    </> : <p><a href="#audience">Save an audience with eligible, labelled segments</a> to compare conversion rates with and without ads.</p>}
    <details><summary>Research only · Criteo conversion benchmark</summary>
      <p>Targeting the highest ranked 20% of {num(study.test)} held-out records. Estimated extra conversions per 100,000 candidates with approximate 95% intervals. These models never score your customer IDs.</p>
      {Object.entries(study.models).map(([name,m])=><p key={name}><strong>{name}</strong> · versus no ads {num(m.no_ads[0])} ({num(m.no_ads[1])} to {num(m.no_ads[2])}) · versus random targeting {num(m.random[0])} ({num(m.random[1])} to {num(m.random[2])})</p>)}
      <p>An interval spanning zero leaves the gain uncertain.</p>
    </details>
  </section>;
}
