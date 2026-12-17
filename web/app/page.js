"use client";
import { useEffect, useState } from "react";
import {CandidateSummary,useCandidate} from "./candidate-summary";
import DemoChecks from "./demo-checks";
import Workspace from "./workspace";
import { campaignRecords } from "./campaign_tools";

function useReport(path) {
  const [report, setReport] = useState({ state: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    fetch(path, { cache: "no-store", signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      })
      .then(setReport)
      .catch(() => {
        if (!controller.signal.aborted) setReport({ state: "offline" });
      });
    return () => controller.abort();
  }, [path]);
  return report;
}

const METRIC_META = {
  roc_auc: { label: "ROC-AUC", note: "Higher is better" },
  average_precision: { label: "Avg Precision", note: "Higher is better" },
  log_loss: { label: "Log Loss", note: "Lower is better" },
};

export default function Home() {
  const [metric, setMetric] = useState("roc_auc");
  const [campaigns, setCampaigns] = useState([]);

  const xgb = useReport("/engagement-experiment");
  const uplift = useReport("/uplift-results");
  const advanced = useReport("/advanced-benchmarks");
  const audience = useReport("/audience-results");
  const behaviour = useReport("/behaviour-results");
  const health = useReport("/health");
  const candidate = useCandidate();

  useEffect(() => {
    setCampaigns(campaignRecords());
  }, []);

  const x = xgb.state === "ready" ? xgb.metrics : null;
  const dfm = advanced["engagement-deepfm"]?.state === "ready" ? advanced["engagement-deepfm"].metrics : null;
  const u = uplift.state === "ready" ? uplift.splits?.test : null;
  const uXgb = advanced["criteo-xgboost-uplift"]?.state === "ready" ? advanced["criteo-xgboost-uplift"].splits?.test : null;
  const aud = audience.data;
  const beh = behaviour.data;

  const engagementRows = [];
  if (x) {
    engagementRows.push({ name: "XGBoost", val: x.xgboost[metric], tone: "" });
  }
  if (dfm) {
    engagementRows.push({ name: "DeepFM", val: dfm.deepfm[metric], tone: "teal" });
    engagementRows.push({ name: "Factorization Machine", val: dfm.fm[metric], tone: "teal" });
  }
  if (x) {
    engagementRows.push({ name: "Logistic Regression", val: x.logistic_regression[metric], tone: "slate" });
    engagementRows.push({ name: "Constant Baseline", val: x.constant_training_rate[metric], tone: "muted" });
  }

  // Sort by selected metric (lower is better for log_loss, higher is better for others)
  engagementRows.sort((a, b) => (metric === "log_loss" ? a.val - b.val : b.val - a.val));
  const maxEng = engagementRows.length ? Math.max(1, ...engagementRows.map((r) => r.val)) : 1;

  const upliftRows = [];
  if (u) {
    upliftRows.push({ name: "Logistic T-Learner", qini: u.logistic_t_learner.qini, auuc: u.logistic_t_learner.auuc, tone: "" });
  }
  if (uXgb) {
    upliftRows.push({ name: "XGBoost T-Learner", qini: uXgb.xgboost_t_learner.qini, auuc: uXgb.xgboost_t_learner.auuc, tone: "teal" });
  }
  if (u) {
    upliftRows.push({ name: "Expected Random", qini: u.expected_random_targeting.qini, auuc: u.expected_random_targeting.auuc, tone: "muted" });
  }
  upliftRows.sort((a, b) => b.qini - a.qini);
  const maxQini = upliftRows.length ? Math.max(0.001, ...upliftRows.map((r) => r.qini)) : 0.001;

  return (
    <Workspace
      active="/dashboard"
      label="Overview"
      title="Advertising overview"
      intro="Complete verified summary across KuaiRand engagement, Criteo causal uplift, audience cohorts, and behaviour analytics."
    >
      {/* 4 KPI Cards (All Verified Data) */}
      <section className="kpi-grid" aria-label="Key performance indicators" style={{ background: "transparent", border: 0, padding: 0 }}>
        <article className="kpi-card">
          <p className="kpi-label">KuaiRand interactions</p>
          <p className="kpi-value">{beh ? beh.summary.interactions.toLocaleString("en-IN") : "—"}</p>
          <p className="kpi-meta">
            <span className="kpi-badge info">Behaviour</span>{" "}
            {beh ? `${(100 * beh.summary.long_view_rate).toFixed(1)}% long-view` : behaviour.state}
          </p>
        </article>

        <article className="kpi-card">
          <p className="kpi-label">Audience cohorts</p>
          <p className="kpi-value">{aud ? aud.training_viewers.toLocaleString("en-IN") : "—"}</p>
          <p className="kpi-meta">
            <span className="kpi-badge info">{aud ? `${aud.segments.length} clusters` : "K-Means"}</span>{" "}
            {aud ? `ARI ${aud.selection.minimum_pairwise_ari.toFixed(3)}` : audience.state}
          </p>
        </article>

        <article className="kpi-card">
          <p className="kpi-label">Top engagement (XGBoost)</p>
          <p className="kpi-value accent">{x ? x.xgboost.roc_auc.toFixed(4) : "—"}</p>
          <p className="kpi-meta">
            <span className="kpi-badge up">ROC-AUC</span>{" "}
            {dfm ? `DeepFM: ${dfm.deepfm.roc_auc.toFixed(4)}` : "May 8 holdout"}
          </p>
        </article>

        <article className="kpi-card">
          <p className="kpi-label">Top uplift (Logistic T)</p>
          <p className="kpi-value success">{u ? u.logistic_t_learner.qini.toFixed(5) : "—"}</p>
          <p className="kpi-meta">
            <span className="kpi-badge up">Qini</span>{" "}
            {uXgb ? `XGB T: ${uXgb.xgboost_t_learner.qini.toFixed(5)}` : "Criteo v2.1 test"}
          </p>
        </article>
      </section>

      {/* KuaiRand Engagement Ranking + Criteo Uplift Ranking */}
      <div className="dash-split">
        <section className="dash-card" aria-label="KuaiRand engagement model ranking">
          <div className="dash-card-head">
            <div>
              <h2>KuaiRand engagement ranking</h2>
              <p style={{ margin: "2px 0 0", fontSize: ".83rem", color: "#64748b" }}>
                {METRIC_META[metric].label} • {METRIC_META[metric].note}
              </p>
            </div>
            <div className="seg-tabs" role="tablist" aria-label="Benchmark metric">
              {Object.entries(METRIC_META).map(([key, info]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={metric === key}
                  className={metric === key ? "active" : ""}
                  onClick={() => setMetric(key)}
                >
                  {info.label}
                </button>
              ))}
            </div>
          </div>

          {engagementRows.length > 0 ? (
            <div className="dist-list" style={{ marginTop: 14 }}>
              {engagementRows.map((row, idx) => (
                <div className="dist-row" key={row.name}>
                  <span className="dist-name">#{idx + 1} {row.name}</span>
                  <div className="dist-track">
                    <div
                      className={`dist-fill ${row.tone}`}
                      style={{ width: `${Math.min(100, (row.val / maxEng) * 100)}%` }}
                    />
                  </div>
                  <span className="dist-pct">{row.val.toFixed(4)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="overview-state" role="status" style={{ marginTop: 16 }}>
              {xgb.state === "loading"
                ? "Loading verified KuaiRand results..."
                : "Results service offline. Start the launcher to view verified benchmarks."}
            </p>
          )}
        </section>

        <section className="dash-card" aria-label="Criteo uplift ranking and workspace status">
          <div className="dash-card-head">
            <h2>Criteo uplift ranking (Qini)</h2>
          </div>

          {upliftRows.length > 0 ? (
            <div className="dist-list" style={{ marginBottom: 16 }}>
              {upliftRows.map((row, idx) => (
                <div className="dist-row" key={row.name}>
                  <span className="dist-name">#{idx + 1} {row.name}</span>
                  <div className="dist-track">
                    <div
                      className={`dist-fill ${row.tone}`}
                      style={{ width: `${Math.max(0, Math.min(100, (row.qini / maxQini) * 100))}%` }}
                    />
                  </div>
                  <span className="dist-pct">{row.qini.toFixed(5)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="overview-state" role="status">
              {uplift.state === "loading" ? "Loading Criteo uplift results..." : "Uplift results unavailable."}
            </p>
          )}

          <span className="rec-pill">
            {health.model_ready ? "● Live prediction model ready" : "○ Prediction service offline"}
          </span>
          <div className="rec-box">
            <strong>
              {campaigns.length > 0
                ? `${campaigns.length} saved campaign${campaigns.length === 1 ? "" : "s"} in workspace`
                : "No campaigns saved yet"}
            </strong>
            <p>
              {campaigns.length > 0
                ? `Latest: ${campaigns[0].name || "Untitled campaign"}`
                : "Create a campaign draft to preview AI targeting and simulate budget outcomes."}
            </p>
          </div>
        </section>
      </div>
      <CandidateSummary report={candidate} compact />
      <DemoChecks />
    </Workspace>
  );
}
