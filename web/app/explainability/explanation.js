"use client";
import { useEffect, useState } from "react";

export default function Explanation({inputs,score}) {
  const [result,setResult]=useState(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/engagement-explanation",{
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify(inputs),signal:controller.signal
    }).then(async response=>{
      if(!response.ok) throw Error();
      const data=await response.json();
      if(data.probability!==score || !Number.isFinite(data.intercept) ||
        !Object.keys(data.terms).length || !Object.values(data.terms).every(Number.isFinite)) throw Error();
      if(!controller.signal.aborted) setResult(data);
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[inputs,score]);
  const terms=result?Object.entries(result.terms).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])):[];
  const maxAbs=Math.max(.1,...terms.map(([,v])=>Math.abs(v)));
  return <section className="dash-card">
    <h2>Why this prediction?</h2>
    <p>The same input time in the model timezone is {new Date(inputs.time_ms).toLocaleString("en-GB",{timeZone:"Asia/Shanghai"})} (UTC+08).</p>
    <p>Positive terms raise logistic log-odds above the intercept. Negative terms lower them. Change one input and predict again to compare. These associations cannot establish an ad effect.</p>
    {!result?<p role="status">{failed?"Explanation unavailable for this prediction.":"Checking contributions..."}</p>:<>
      <h3>Signed feature contributions (intercept {result.intercept.toFixed(3)})</h3>
            <div className="dist-list">
              {terms.map(([k, v]) => {
                const isPos = v >= 0;
                const widthPct = Math.min(100, (Math.abs(v) / maxAbs) * 100);
                return (
                  <div className="dist-row" key={k}>
                    <span className="dist-name" style={{ fontSize: ".82rem" }}>{k}</span>
                    <div className="dist-track">
                      <div
                        className="dist-fill"
                        style={{
                          width: `${widthPct}%`,
                          background: isPos ? "#2563eb" : "#ef4444",
                        }}
                      />
                    </div>
                    <span
                      className="dist-pct"
                      style={{ color: isPos ? "#2563eb" : "#ef4444", fontSize: ".82rem" }}
                    >
                      {isPos ? "+" : ""}{v.toFixed(3)}
                    </span>
                  </div>
                );
              })}
            </div>
    </>}
  </section>;
}
