"use client";
import { useEffect, useState } from "react";
import { campaignRecords } from "../campaign_tools";

export default function ActiveBrief() {
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    const list = campaignRecords();
    if (list.length > 0) {
      setDraft(list[0]);
    }
  }, []);

  if (!draft) {
    return (
      <section className="dash-card" style={{ marginBottom: 18 }}>
        <div className="dash-card-head">
          <div>
            <h2>No active campaign draft</h2>
            <p style={{ margin: "2px 0 0", fontSize: ".86rem", color: "#64748b" }}>
              Create a campaign in Campaign Manager to get a tailored targeting recommendation and pre-filled budget simulation.
            </p>
          </div>
          <a className="btn-primary" href="/campaigns">Create Campaign</a>
        </div>
      </section>
    );
  }

  const isConversion = /convers|sale|lead|visit/i.test(draft.objective || "");
  const recommendation = isConversion
    ? "Causal Uplift Targeting (Criteo T-Learner)"
    : "Behaviour-Informed Targeting (KuaiRand Engagement)";
  const reason = isConversion
    ? "Your goal focuses on conversions/visits—prioritise persuadable users who convert because of the ad."
    : "Your goal focuses on engagement/awareness—prioritise users with high predicted long-view probability.";

  return (
    <section className="dash-card" style={{ marginBottom: 18 }} aria-label="Active campaign brief">
      <div className="dash-card-head">
        <div>
          <p className="eng-kicker" style={{ margin: "0 0 2px" }}>Active Campaign Brief</p>
          <h2>{draft.name || "Untitled Campaign"}</h2>
          <p style={{ margin: "2px 0 0", fontSize: ".86rem", color: "#475569" }}>
            Objective: <strong>{draft.objective || "Engagement"}</strong> • Budget:{" "}
            <strong>₹{Number(draft.budget || 10000).toLocaleString("en-IN")}</strong> • Duration:{" "}
            <strong>{draft.days || 7} days</strong>
          </p>
        </div>
        <a className="btn-primary" href="/simulator">Simulate This Budget →</a>
      </div>

      <div className="rec-box" style={{ marginBottom: 0 }}>
        <strong>Recommended Approach: {recommendation}</strong>
        <p>{reason}</p>
      </div>
    </section>
  );
}
