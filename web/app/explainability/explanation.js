"use client";
import { useEffect, useState } from "react";

export default function Explanation() {
  const [seconds, setSeconds] = useState(20);
  const [tab, setTab] = useState(1);
  const [hour, setHour] = useState(18);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError("");
    const timer = setTimeout(async () => {
      setBusy(true);
      setError("");
      const hh = String(hour).padStart(2, "0");
      const timeMs = Date.parse(`2022-05-08T${hh}:00:00+08:00`);
      const request = {
        duration_ms: Math.round(seconds * 1000),
        tab: Number(tab),
        time_ms: timeMs,
      };
      try {
        const r = await fetch("/engagement-explanation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        const body = await r.json();
        if (!r.ok) throw Error(body?.detail?.message || "Check all input values.");
        setResult(body);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [seconds, tab, hour]);

  const terms = result ? Object.entries(result.terms) : [];
  const maxAbs = terms.length
    ? Math.max(0.1, ...terms.map(([, v]) => Math.abs(v)))
    : 1;

  return (
    <section className="dash-card" style={{ marginTop: 18 }} aria-label="Real-time What-If Explainability Sandbox">
      <div className="dash-card-head">
        <div>
          <p className="eng-kicker" style={{ margin: "0 0 2px" }}>Live Logistic Model • Real-Time Decomposition</p>
          <h2>Interactive &ldquo;What-If&rdquo; Feature Sandbox</h2>
          <p style={{ margin: "2px 0 0", fontSize: ".85rem", color: "#64748b" }}>
            Drag the sliders to see how video duration, recommendation tab, and time of day shift the predicted long-view probability and signed log-odds terms.
          </p>
        </div>
        {result && (
          <div style={{ textAlign: "right" }}>
            <span className="kpi-label" style={{ display: "block", marginBottom: 2 }}>Predicted Long-View</span>
            <span className="kpi-value" style={{ fontSize: "1.9rem" }}>
              {(result.probability * 100).toFixed(1)}%
            </span>
          </div>
        )}
      </div>

      <div className="dash-split" style={{ marginBottom: 0 }}>
        <div>
          <label className="work-slider">
            <span>Video Duration: <strong>{seconds}s</strong></span>
            <input
              type="range"
              min={1}
              max={180}
              step={1}
              value={seconds}
              onChange={(e) => setSeconds(Number(e.target.value))}
            />
          </label>

          <label className="work-slider">
            <span>Recommendation Tab: <strong>Tab {tab}</strong></span>
            <input
              type="range"
              min={0}
              max={14}
              step={1}
              value={tab}
              onChange={(e) => setTab(Number(e.target.value))}
            />
          </label>

          <label className="work-slider">
            <span>Hour of Day (UTC+08:00): <strong>{String(hour).padStart(2, "0")}:00</strong></span>
            <input
              type="range"
              min={0}
              max={23}
              step={1}
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
            />
          </label>

          <p style={{ fontSize: ".8rem", color: "#64748b", marginTop: 10 }}>
            {busy ? "Updating live explanation..." : "Signed log-odds terms from the installed logistic model (not SHAP values or causal effects)."}
          </p>
          {error && <p className="error" role="alert">{error}</p>}
        </div>

        <div>
          <h3 style={{ margin: "0 0 10px", fontSize: ".95rem", color: "#0f172a" }}>
            Signed Feature Contributions {result ? `(Intercept: ${result.intercept.toFixed(3)})` : ""}
          </h3>
          {result ? (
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
          ) : (
            <p className="overview-state" role="status">
              {error ? "Could not reach explanation service." : "Loading live feature contributions..."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
