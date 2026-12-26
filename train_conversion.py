"""Offline conversion benchmark. Run from the project root with numpy, pandas and sklearn."""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import log_loss

FEATURES = [f"f{i}" for i in range(12)]


def policy(t, y, score):
    # Fixed reach, ties broken by randomized test order. Compare on the same rows.
    take = np.zeros(len(t))
    take[np.argsort(-score, kind="stable")[:len(t)//5]] = 1
    results = {}
    for label, weights in [("no_ads", take), ("random", take - take.mean())]:
        treated = (weights*y)[t == 1]
        control = (weights*y)[t == 0]
        delta = treated.mean() - control.mean()
        se = np.sqrt(treated.var(ddof=1)/len(treated) + control.var(ddof=1)/len(control))
        results[label] = [round(float(v*100000), 3) for v in (delta, delta-1.96*se, delta+1.96*se)]
    return results


def main():
    rng = np.random.default_rng(20261226)
    path = next(Path("data/raw/criteo-uplift").glob("*v2.1.csv.gz"))
    parts = []
    total = 0
    for chunk in pd.read_csv(path, usecols=FEATURES+["treatment","conversion"], dtype="float32", chunksize=150000):
        total += len(chunk)
        parts.append(chunk.loc[rng.random(len(chunk)) < .32].copy())
    data = pd.concat(parts, ignore_index=True).sample(frac=1, random_state=312)
    del parts
    assert data.notna().all().all() and all(set(data[k]) == {0,1} for k in ["conversion","treatment"])
    train, test = np.array_split(data.index.to_numpy(), 2)
    a, b = data.loc[train], data.loc[test]
    tx = b.treatment.to_numpy()
    y = b.conversion.to_numpy()
    result = dict(source_rows=total, train=len(a), test=len(b), conversions=int(y.sum()),
                  controls=int((tx==0).sum()), models={})
    for name, factory in [
        ("Logistic", lambda: make_pipeline(StandardScaler(), LogisticRegression(max_iter=150))),
        ("Boosted trees", lambda: HistGradientBoostingClassifier(max_iter=70, max_leaf_nodes=15,
                                     min_samples_leaf=300, random_state=72, early_stopping=False))]:
        pred = []
        for arm in (0,1):
            group = a[a.treatment == arm]
            model = factory().fit(group[FEATURES],group.conversion)
            pred.append(model.predict_proba(b[FEATURES])[:,1])
        metrics = policy(tx, y, pred[1]-pred[0])
        metrics["log_loss"] = round(float(log_loss(y, np.where(tx, pred[1], pred[0]))), 7)
        result["models"][name] = metrics
        print(name, metrics, flush=True)
    print(result)
    Path("web/app/campaigns/conversion-benchmark.json").write_text(json.dumps(result,indent=2)+"\n")


if __name__ == "__main__":
    main()

