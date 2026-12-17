# AdIntel AI | Next steps

Snapshot: 16 December 2026. Git baseline: cc35936aa13c82d7b87151eca2a8d7cab499727e.

## 1. Verify and demo the current product
Follow [the experiments guide](docs/EXPERIMENTS.md) to install pinned dependencies and start the dashboard. No dataset is needed to view verified results or run logistic inference. Demo Overview, Engagement, Audience/Behaviour, and Model Intelligence, then show a draft and a hypothetical scenario. Confirm the documented test numbers before presenting. Keep the presentation PDF beside the handoff.

## 2. Evaluate whether XGBoost should replace serving logistic
XGBoost leads the offline engagement comparison (0.591401 log loss, 0.638126 ROC-AUC). The current dashboard still serves logistic regression. Before switching: export a safe, validated, non-executable inference model with feature ordering, preprocessing schema and digest; test prediction parity against Colab, calibration, latency and invalid-input handling; compare on the preserved holdout and a separate validation split. Keep logistic as a rollback option. Only switch if the benefit is worth the serving complexity.

## 3. Leave separate tracks separate
Criteo logistic T-learner led the 50,000-row test (AUUC 0.005799 vs XGBoost 0.004870); neither is a live ad predictor. Further uplift work should use the same assignment/visit definitions and report test only after choices are fixed. Audience cohorts describe historic KuaiRand behavior; validate stability and coverage, not buying intent or Criteo identity. Behaviour remains descriptive.

## 4. Optional research follow-up
DCN-v2 is planned, not trained. After the serving decision, test it in Colab on a comparable feature set and holdout, with tuning restricted to validation. Replace no artifact until the new pair passes checks. The user controls Colab runs. Raw dataset licenses and sources are in the experiments guide; do not upload raw data, individual records, secrets, or Colab outputs.

No live ads are delivered. Campaign values are hypothetical.
