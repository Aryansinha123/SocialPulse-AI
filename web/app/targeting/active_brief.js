"use client";
import {useDraft} from "../local_tools";

export default function ActiveBrief() {
  const draft=useDraft();

  if (draft === undefined) return <p role="status">Reading saved draft...</p>;
  if (!draft) {
    return (
      <section className="dash-card" style={{ marginBottom: 18 }}>
        <div className="dash-card-head">
          <div>
            <h2>No active campaign draft</h2>
            <p style={{ margin: "2px 0 0", fontSize: ".86rem", color: "#64748b" }}>
              Create a campaign in Campaign Manager to get an evidence preview and pre-filled budget simulation.
            </p>
          </div>
          <a className="btn-primary" href="/campaigns">Create Campaign</a>
        </div>
      </section>
    );
  }

  const reason = draft.objective==="Website visits"
    ? "Use the visit decision check to compare historical incremental website visits over random targeting."
    : "KuaiRand provides historical long-view evidence only. Awareness and ad impact are unmeasured here.";
  return (
    <section className="dash-card" style={{ marginBottom: 18 }} aria-label="Active campaign brief">
      <div className="dash-card-head">
        <div>
          <p className="eng-kicker" style={{ margin: "0 0 2px" }}>Active Campaign Brief</p>
          <h2>{draft.name || "Untitled Campaign"}</h2>
          <p style={{ margin: "2px 0 0", fontSize: ".86rem", color: "#475569" }}>
            Objective: <strong>{draft.objective}</strong> • Budget:{" "}
            <strong>₹{Number(draft.budget).toLocaleString("en-IN")}</strong> • Duration:{" "}
            <strong>{draft.duration} days</strong>
          </p>
        </div>
        <a className="btn-primary" href="/simulator">Simulate This Budget →</a>
      </div>

      <div className="rec-box" style={{ marginBottom: 0 }}>
        <strong>{draft.phase || "Draft"} / {draft.strategy}</strong>
        <p>{reason}</p><a href="/campaigns#strategy">Review saved strategy</a>
      </div>
    </section>
  );
}
