"use client";
import { useEffect, useState } from "react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function ScheduleRecommender() {
  const [state, setState] = useState({ status: "loading" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const c = new AbortController();
    Promise.all([
      fetch("/behaviour-results", { cache: "no-store", signal: c.signal })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/audience-results", { cache: "no-store", signal: c.signal })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([beh, aud]) => {
      if (c.signal.aborted) return;
      const heatmap = beh?.state === "ready" ? beh.data.heatmap : [];
      const segments = aud?.state === "ready" ? aud.data.segments : [];
      if (!heatmap.length && !segments.length) {
        setState({ status: "offline" });
        return;
      }
      const topWindows = [...heatmap]
        .sort((a, b) => b.interactions - a.interactions)
        .slice(0, 5);
      const peakInteractions = topWindows[0]?.interactions || 1;
      const topCohort = segments.filter(s=>Number.isFinite(s.holdout_long_view_rate)).sort(
        (a, b) => (b.holdout_long_view_rate) - (a.holdout_long_view_rate)
      )[0];
      setState({
        status: "ready",
        topWindows,
        peakInteractions,
        topCohort,
      });
    });
    return () => c.abort();
  }, []);

  function copyPlan() {
    if (state.status !== "ready") return;
    const lines = [
      "AdIntel AI — KuaiRand historical activity and cohorts, separate aggregates only",
      state.topCohort
        ? `Highest observed cohort rate: ${state.topCohort.segment_id.replace("segment-", "Segment ")} (${(
            (state.topCohort.holdout_long_view_rate) * 100
          ).toFixed(1)}% May 8 holdout long-view rate)`
        : "",
      "Historical interaction counts (Asia/Shanghai)",
      ...state.topWindows.map(
        (w, i) =>
          `#${i + 1} ${DAYS[w.weekday] ?? `Day ${w.weekday}`} ${String(w.hour).padStart(
            2,
            "0"
          )}:00 — ${w.interactions.toLocaleString("en-IN")} interactions`
      ),
    ].filter(Boolean);
    if(!navigator.clipboard){setCopied("blocked");return;}
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(()=>setCopied("blocked"));
  }

  return (
    <section className="dash-card" style={{ marginTop: 18, marginBottom: 18 }} aria-label="Historical KuaiRand summaries">
      <div className="dash-card-head">
        <div>
          <p className="eng-kicker" style={{ margin: "0 0 2px" }}>Behaviour + Audience Intelligence</p>
          <h2>Historical activity and returning viewers</h2>
          <p style={{ margin: "2px 0 0", fontSize: ".85rem", color: "#64748b" }}>
            Automatically extracts the highest-activity weekday/hour windows and top long-view cohort from verified KuaiRand data.
          </p>
        </div>
        {state.status === "ready" && (
          <button type="button" onClick={copyPlan}>
            {copied==="blocked"?"Copy blocked · retry":copied ? "Copied!" : "Copy historical summary"}
          </button>
        )}
      </div>

      {state.status === "loading" && (
        <p className="overview-state" role="status">Analyzing Behaviour heatmap &amp; Audience cohorts...</p>
      )}
      {state.status === "offline" && (
        <p className="overview-state" role="status">
          Verified KuaiRand aggregates unavailable. Check the behaviour and audience exports.
        </p>
      )}
      {state.status === "ready" && (
        <div className="dash-split" style={{ marginBottom: 0 }}>
          {!state.topWindows.length?<p>Activity unavailable.</p>:<div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Day</th>
                  <th>Hour (UTC+08:00)</th>
                  <th>Interactions</th>
                  <th>Relative Intensity</th>
                </tr>
              </thead>
              <tbody>
                {state.topWindows.map((w, i) => {
                  const pct = (w.interactions / state.peakInteractions) * 100;
                  return (
                    <tr key={`${w.weekday}-${w.hour}`}>
                      <td className="num" style={{ color: "#2563eb" }}>#{i + 1}</td>
                      <td><strong>{DAYS[w.weekday] ?? `Day ${w.weekday}`}</strong></td>
                      <td className="num">{String(w.hour).padStart(2, "0")}:00</td>
                      <td className="num">{w.interactions.toLocaleString("en-IN")}</td>
                      <td>
                        <div className="dist-track" style={{ width: 90 }}>
                          <div className="dist-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>}

          <div>
            {!state.topCohort?<p>No verified cohort rate available.</p>:(
              <div className="rec-box">
                <strong>
                  Highest observed cohort rate: {state.topCohort.segment_id.replace("segment-", "Segment ")}
                </strong>
                <p>
                  Achieved{" "}
                  <strong>
                    {((state.topCohort.holdout_long_view_rate) * 100).toFixed(1)}%
                  </strong>{" "}
                  long-view rate on the May 8 holdout ({state.topCohort.holdout_returning_viewers.toLocaleString("en-IN")}{" "}
                  returning viewers). These separate aggregates cannot identify an optimal ad schedule.
                </p>
              </div>
            )}
            <div className="rec-links">
              <a className="rec-link-item" href="#activity">
                <span>Inspect Full Behaviour Heatmap</span>
                <span aria-hidden="true">→</span>
              </a>
              <a className="rec-link-item" href="#heldout-cohort-title">
                <span>Inspect Audience Cohorts</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
