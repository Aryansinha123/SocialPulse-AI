"use client";
import { useEffect, useState } from "react";
import Navigation from "../navigation";

const decimal = (x) => x.toFixed(3);
const count = (x) => x.toLocaleString("en-US");

export default function EngagementResults() {
  const [report, setData] = useState({ state: "loading", message: "Loading verified results..." });
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch("/engagement-results", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw Error();
        setData(await response.json());
      } catch {
        if (!controller.signal.aborted) setData({ state: "offline", message: "Results could not be loaded. Refresh to try again." });
      }
    })();
    return () => controller.abort();
  }, []);
  const [experiment, setExperiment] = useState({ state: "loading", message: "Checking for an XGBoost evaluation..." });
  useEffect(() => {
    const controller = new AbortController();
    fetch("/engagement-experiment", { cache: "no-store", signal: controller.signal })
      .then((r) => { if (!r.ok) throw Error(); return r.json(); }).then(setExperiment)
      .catch(() => { if (!controller.signal.aborted) setExperiment({ state: "offline", message: "The XGBoost evaluation could not be loaded." }); });
    return () => controller.abort();
  }, []);
  const ready = report.state === "ready";
  const model = ready ? report.metrics.logistic_regression : null;
  const reference = ready ? report.metrics.constant_training_rate : null;
  const improvement = ready && reference.log_loss > 0 ? 100 * (reference.log_loss - model.log_loss) / reference.log_loss : null;
  const labels = [
    ["Log loss", "log_loss", "Lower is better"],
    ["ROC-AUC", "roc_auc", "Higher is better"],
    ["Average precision", "average_precision", "Higher is better"],
  ];
  return <main className="eng-report">
    <Navigation current="engagement" />
    <header className="eng-header">
      <p className="eng-kicker">Model evaluation <span aria-hidden="true">/</span> KuaiRand-Pure</p>
      <h1>Video engagement results</h1>
      <p>How well does the model predict a long view on a later day it never trained on?</p>
    </header>
    {!ready ? <section className="eng-empty" aria-label="Results status"><h2>{report.state === "loading" ? "Checking results" : "Results unavailable"}</h2><p role="status">{report.message}</p></section> : <>
      <section className="eng-hero" aria-labelledby="hero-title">
        <div className="eng-hero-copy">
          <p className="eng-kicker">01 <span aria-hidden="true">/</span> Primary holdout metric</p>
          <h2 id="hero-title">Log loss</h2>
          <p className="eng-score">{decimal(model.log_loss)}</p>
          {improvement !== null && improvement > 0 && <p className="eng-delta">{improvement.toFixed(1)}% lower than the constant baseline</p>}
          <p>Lower is better. Log loss measures prediction quality, not the percentage of videos watched or the model's accuracy.</p>
        </div>
        <div className="eng-compare">
          <h3>Same holdout, same run</h3>
          <dl>
            <div><dt>Logistic regression</dt><dd>{decimal(model.log_loss)}</dd></div>
            <div><dt>Constant training-rate baseline</dt><dd>{decimal(reference.log_loss)}</dd></div>
          </dl>
          <p>The baseline predicts the same probability for every interaction.</p>
        </div>
      </section>
      <dl className="eng-split" aria-label="Evaluation sample">
        <div><dt>Holdout date</dt><dd><time dateTime={report.holdout_day}>May 8, 2022</time></dd></div>
        <div><dt>Holdout interactions</dt><dd>{count(report.holdout_rows)}</dd></div>
        <div><dt>Sampled training interactions</dt><dd>{count(report.sampled_train_rows)}</dd></div>
      </dl>
      <section className="eng-metrics" aria-labelledby="metric-title">
        <p className="eng-kicker">02 <span aria-hidden="true">/</span> Benchmark comparison</p>
        <h2 id="metric-title">All evaluation metrics</h2>
        <div className="table-wrap"><table><thead><tr><th scope="col">Metric</th><th scope="col">Logistic regression</th><th scope="col">Constant baseline</th></tr></thead>
          <tbody>{labels.map(([label, key, direction]) => <tr key={key}><th scope="row">{label}<small>{direction}</small></th><td>{decimal(model[key])}</td><td>{decimal(reference[key])}</td></tr>)}</tbody>
        </table></div>
      </section>
      <section className="eng-metrics" aria-labelledby="exp-title">
        <p className="eng-kicker">03 <span aria-hidden="true">/</span> Model experiment</p>
        <h2 id="exp-title">XGBoost comparison</h2>
        {experiment.state !== "ready" ? <p role="status">{experiment.message}</p> : <>
          <p>All three methods were evaluated together on the same {count(experiment.holdout_rows)} held-out interactions. The live model is still logistic regression.</p>
          <div className="table-wrap"><table><thead><tr><th scope="col">Model</th><th scope="col">Log loss</th><th scope="col">ROC-AUC</th><th scope="col">Average precision</th></tr></thead>
            <tbody>{[["XGBoost", "xgboost"], ["Logistic regression", "logistic_regression"], ["Constant baseline", "constant_training_rate"]].map(([name, key]) =>
              <tr key={key}><th scope="row">{name}</th><td>{decimal(experiment.metrics[key].log_loss)}</td><td>{decimal(experiment.metrics[key].roc_auc)}</td><td>{decimal(experiment.metrics[key].average_precision)}</td></tr>)}</tbody>
          </table></div>
        </>}
      </section>
      <footer className="eng-footer"><b>Source:</b> Imported KuaiRand-Pure engagement Colab evaluation. Both approaches were measured on the same latest labeled day (UTC+08:00). Long-view prediction is separate from ad click-through rate and causal uplift.</footer>
    </>}
  </main>;
}
