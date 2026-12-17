"use client";
import { useEffect, useState } from "react";
import Workspace from "../workspace";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const count = (v) => v.toLocaleString("en-IN");

export default function Page() {
  const [data, setData] = useState({ state: "loading" });

  useEffect(() => {
    const a = new AbortController();
    fetch("/behaviour-results", { signal: a.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setData)
      .catch(() => {
        if (!a.signal.aborted) setData({ state: "offline" });
      });
    return () => a.abort();
  }, []);

  const stats = data.data;
  const peak = stats ? Math.max(1, ...stats.heatmap.map((x) => x.interactions)) : 1;
  const actionEntries = stats ? Object.entries(stats.action_totals) : [];
  const maxAction = actionEntries.length ? Math.max(1, ...actionEntries.map(([, v]) => v)) : 1;

  return (
    <Workspace
      active="/behaviour"
      label="Intelligence"
      title="Behaviour Analytics"
      intro="Explore verified aggregate activity from KuaiRand’s two standard recommendation logs."
    >
      {!stats ? (
        <section className="dash-card">
          <p className="overview-state" role="status">
            {data.state === "loading"
              ? "Checking imported results..."
              : data.state === "offline"
              ? "Aggregate results service unavailable."
              : data.message}
          </p>
        </section>
      ) : (
        <>
          <section
            className="kpi-grid"
            aria-label="Behaviour summary"
            style={{ background: "transparent", border: 0, padding: 0 }}
          >
            <article className="kpi-card">
              <p className="kpi-label">Total interactions</p>
              <p className="kpi-value">{count(stats.summary.interactions)}</p>
              <p className="kpi-meta">
                <span className="kpi-badge info">KuaiRand</span> Standard logs
              </p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Long views</p>
              <p className="kpi-value accent">{count(stats.summary.long_views)}</p>
              <p className="kpi-meta">High-attention plays</p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Long-view rate</p>
              <p className="kpi-value success">{(100 * stats.summary.long_view_rate).toFixed(1)}%</p>
              <p className="kpi-meta">Overall engagement</p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Date window</p>
              <p className="kpi-value" style={{ fontSize: "1.15rem", lineHeight: 1.35 }}>
                {stats.summary.first_date} → {stats.summary.last_date}
              </p>
              <p className="kpi-meta">Asia/Shanghai</p>
            </article>
          </section>

          <section className="dash-card" style={{ marginBottom: 20 }}>
            <div className="dash-card-head">
              <div>
                <h2>User activity heatmap</h2>
                <p style={{ margin: "2px 0 0", fontSize: ".83rem", color: "#64748b" }}>
                  Interactions by weekday and hour (Asia/Shanghai)
                </p>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    {Array.from({ length: 24 }, (_, h) => (
                      <th scope="col" key={h} style={{ fontSize: ".75rem", padding: "6px 5px" }}>
                        {h}h
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {days.map((day, d) => (
                    <tr key={day}>
                      <th scope="row" style={{ fontSize: ".82rem" }}>{day}</th>
                      {Array.from({ length: 24 }, (_, h) => {
                        const point = stats.heatmap.find((x) => x.weekday === d && x.hour === h);
                        const val = point?.interactions ?? 0;
                        const alpha = (0.85 * val) / peak;
                        return (
                          <td
                            key={h}
                            title={`${day} ${h}:00 — ${count(val)} interactions`}
                            style={{
                              backgroundColor: `rgba(37, 99, 235, ${alpha.toFixed(3)})`,
                              color: alpha > 0.45 ? "#ffffff" : "#0f172a",
                              fontSize: ".72rem",
                              padding: "6px 5px",
                              textAlign: "center",
                            }}
                          >
                            {val > 0 ? count(val) : "0"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dash-card">
            <div className="dash-card-head">
              <div>
                <h2>Engagement behaviour — action totals</h2>
                <p style={{ margin: "2px 0 0", fontSize: ".83rem", color: "#64748b" }}>
                  Verified interaction counts across standard logs
                </p>
              </div>
            </div>
            <div className="dist-list">
              {actionEntries.map(([key, value], idx) => (
                <div className="dist-row" key={key}>
                  <span className="dist-name" style={{ textTransform: "capitalize" }}>
                    {key.replace(/_/g, " ")}
                  </span>
                  <div className="dist-track">
                    <div
                      className={`dist-fill ${idx % 2 === 1 ? "teal" : ""}`}
                      style={{ width: `${Math.min(100, (value / maxAction) * 100)}%` }}
                    />
                  </div>
                  <span className="dist-pct" style={{ width: "auto", minWidth: 64 }}>
                    {count(value)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </Workspace>
  );
}
