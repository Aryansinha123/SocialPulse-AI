"use client";
import { useEffect, useState } from "react";
import Navigation from "../navigation";

const format = (x) => x.toFixed(6);

export default function Uplift() {
  const [data, setData] = useState({ state: "loading", message: "Loading verified results..." });
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch("/uplift-results", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw Error();
        setData(await response.json());
      } catch {
        if (!controller.signal.aborted) setData({ state: "offline", message: "Results could not be loaded. Refresh to try again." });
      }
    })();
    return () => controller.abort();
  }, []);
  return <main className="eng-report">
    <Navigation current="uplift" />
    <header><div className="eyebrow">AdIntel AI | Corrected Criteo v2.1</div>
      <h1>Ad-treatment uplift</h1>
      <p>Estimate how randomized assignment to advertising changes the probability of a visit.</p></header>
    <section aria-labelledby="uplift-status"><h2 id="uplift-status">Criteo benchmark</h2>
      {data.state !== "ready" ? <p className="notice" role="status">{data.message}</p> : <>
        <p className="ready" role="status">Validated aggregate Colab results loaded.</p>
        {[["Validation", data.splits.validation], ["Held-out test", data.splits.test]].map(([label, row]) =>
          <div key={label}><h3>{label} ({row.rows.toLocaleString("en-US")} rows)</h3>
            <div className="table-wrap"><table><thead><tr><th>Targeting method</th><th>AUUC</th><th>Qini</th></tr></thead>
              <tbody>{[["Expected random", row.expected_random_targeting], ["Logistic T-learner", row.logistic_t_learner]].map(([name, score]) =>
                <tr key={name}><th scope="row">{name}</th><td>{format(score.auuc)}</td><td>{format(score.qini)}</td></tr>)}</tbody></table></div>
          </div>)}
      </>}
      <p>AUUC is the unnormalized inverse-propensity-weighted area under the uplift curve. Qini is AUUC minus expected-random AUUC. These are offline estimates, not live campaign results.</p>
    </section>

  </main>;
}
