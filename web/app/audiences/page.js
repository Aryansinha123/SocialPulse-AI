"use client";
import { useEffect, useState } from "react";
import Activity from "./activity";
import ScheduleRecommender from "../reports/schedule_recommender";
import Workspace from "../workspace";
import {AudienceHoldout} from "../research-charts";

const n = (x) => x.toLocaleString("en-IN");
const pct = (x) => (x === null ? "No observed sample" : (100 * x).toFixed(1) + "%");

export default function Page() {
  const [result, setResult] = useState({ state: "loading" });

  useEffect(() => {
    const c = new AbortController();
    fetch("/audience-results", { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setResult)
      .catch(() => {
        if (!c.signal.aborted) setResult({ state: "offline" });
      });
    return () => c.abort();
  }, []);

  const x = result.state === "ready" ? result.data : null;

  return (
    <Workspace
      active="/audiences"
      label="Intelligence"
      title="Audience Intelligence"
      intro="Explore behaviour cohorts from the KuaiRand standard logs. These are not ad audiences, interests, buyer profiles, or Criteo users."
    >
      {x ? (
        <>
          <section
            className="kpi-grid"
            aria-label="Cohort evaluation summary"
            style={{ background: "transparent", border: 0, padding: 0 }}
          >
            <article className="kpi-card">
              <p className="kpi-label">Training viewers</p>
              <p className="kpi-value">{n(x.training_viewers)}</p>
              <p className="kpi-meta">
                <span className="kpi-badge info">Pre-May 8</span> Fixed before holdout
              </p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Behavioural segments</p>
              <p className="kpi-value">{x.segments.length}</p>
              <p className="kpi-meta">
                <span className="kpi-badge info">K-Means</span> Cohort clusters
              </p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Silhouette score</p>
              <p className="kpi-value accent">{x.selection.silhouette.toFixed(3)}</p>
              <p className="kpi-meta">Cluster separation</p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Min pairwise ARI</p>
              <p className="kpi-value success">{x.selection.minimum_pairwise_ari.toFixed(3)}</p>
              <p className="kpi-meta">Seed stability</p>
            </article>
          </section>

          <section className="work-panel" aria-labelledby="heldout-cohort-title">
            <h2 id="heldout-cohort-title">Compare returning viewers on the holdout</h2>
            <AudienceHoldout segments={x.segments} />
          </section>
          <div className="work-grid">
            {x.segments.map((s) => {
              const trainShare = x.training_viewers > 0 ? (s.train_viewers / x.training_viewers) * 100 : 0;
              return (
                <section className="dash-card" key={s.segment_id}>
                  <div className="dash-card-head">
                    <h2>{s.segment_id.replace("segment-", "Segment ")}</h2>
                    <span className="kpi-badge info">{trainShare.toFixed(1)}% of viewers</span>
                  </div>
                  <p style={{ margin: "0 0 12px", fontSize: ".88rem", color: "#475569" }}>
                    <strong>{n(s.train_viewers)}</strong> training viewers •{" "}
                    {s.training_mean_features.count.toFixed(1)} avg interactions •{" "}
                    {s.training_mean_features.active_days.toFixed(1)} active days •{" "}
                    {s.training_mean_features.avg_watch_seconds.toFixed(1)}s avg watch
                  </p>
                  <div className="dist-list">
                    <div className="dist-row">
                      <span className="dist-name">Train long-view</span>
                      <div className="dist-track">
                        <div
                          className="dist-fill teal"
                          style={{ width: `${Math.min(100, (s.training_mean_features.long_view_rate ?? 0) * 100)}%` }}
                        />
                      </div>
                      <span className="dist-pct">{pct(s.training_mean_features.long_view_rate)}</span>
                    </div>
                  </div>
                  <p>Use this cohort as a historical reference for a creative test. Validate the result with your own viewers.</p>
                  <a className="overview-link" href={"/campaigns?cohort="+encodeURIComponent(s.segment_id)}>Review as a draft note</a>
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <section className="dash-card">
          <h2>Segment results</h2>
          <p className="overview-state" role="status">
            {result.state === "loading"
              ? "Checking for validated cohort results..."
              : result.message || "The results service is unavailable."}
          </p>
        </section>
      )}
      <p style={{ marginTop: 18 }}>
        <a className="work-action" href="#activity">Explore aggregate behaviour →</a>
      </p>
      <Activity />
      <ScheduleRecommender />
    </Workspace>
  );
}
