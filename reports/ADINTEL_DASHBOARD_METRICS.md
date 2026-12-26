# AdIntel AI | Dashboard metrics inventory

Local, validated snapshot of measured results. The CSV contains the same values at full precision plus chart aggregates and non-model status definitions. No raw interactions, viewer IDs, private drafts or browser storage were read.

## Engagement | KuaiRand-Pure

May 8, 2022 chronological holdout (Asia/Shanghai): 15,581 interactions; 60,000 earlier training samples for the model runs. Lower log loss and higher ROC-AUC/AP are better. Compare within a run first. Serving logistic has its own run; offline XGBoost, FM and DeepFM are not deployed predictors.

| Run | Model/reference | Log loss | ROC-AUC | Average precision |
|---|---|---|---|---|
| Historical recorded benchmark | constant_training_rate | 0.629366 | 0.500000 | 0.323022 |
| Historical recorded benchmark | logistic_regression | 0.598883 | 0.598636 | 0.378524 |
| Serving logistic export | constant_training_rate | 0.629366 | 0.500000 | 0.323022 |
| Serving logistic export | logistic_regression | 0.598884 | 0.598495 | 0.378342 |
| Paired XGBoost | constant_training_rate | 0.629366 | 0.500000 | 0.323022 |
| Paired XGBoost | logistic_regression | 0.598930 | 0.598241 | 0.377990 |
| Paired XGBoost | xgboost | 0.591401 | 0.638126 | 0.419393 |
| Paired DeepFM/FM | constant_training_rate | 0.629366 | 0.500000 | 0.323022 |
| Paired DeepFM/FM | logistic_regression | 0.598930 | 0.598241 | 0.377990 |
| Paired DeepFM/FM | fm | 0.597934 | 0.605726 | 0.392057 |
| Paired DeepFM/FM | deepfm | 0.592094 | 0.630209 | 0.413701 |

Per-input long-view probability, intercept and signed explanation components are live inference, not fixed benchmark metrics. The explanations are on a log-odds scale and are not SHAP values.

## Uplift | Corrected Criteo v2.1

Target: visit. Treatment is randomized assignment. AUUC is signed IPW area; Qini subtracts expected-random AUUC. Same-run, same-split comparisons only. Validation is not the held-out test. No live individual lift prediction.

| Run | Split | Model/reference | Rows | Visit rate | Treatment rate | AUUC | Qini |
|---|---|---|---|---|---|---|---|
| Installed logistic uplift | validation | expected_random_targeting | 37,500 | 0.048053 | 0.850000 | 0.005051 | 0.000000 |
| Installed logistic uplift | validation | logistic_t_learner | 37,500 | 0.048053 | 0.850000 | 0.011458 | 0.006407 |
| Installed logistic uplift | test | expected_random_targeting | 50,000 | 0.045840 | 0.850000 | 0.002886 | 0.000000 |
| Installed logistic uplift | test | logistic_t_learner | 50,000 | 0.045840 | 0.850000 | 0.005799 | 0.002913 |
| Paired uplift run | validation | expected_random_targeting | 37,500 | 0.048053 | 0.850000 | 0.005051 | 0.000000 |
| Paired uplift run | validation | logistic_t_learner | 37,500 | 0.048053 | 0.850000 | 0.011458 | 0.006407 |
| Paired uplift run | validation | xgboost_t_learner | 37,500 | 0.048053 | 0.850000 | 0.012910 | 0.007859 |
| Paired uplift run | test | expected_random_targeting | 50,000 | 0.045840 | 0.850000 | 0.002886 | 0.000000 |
| Paired uplift run | test | logistic_t_learner | 50,000 | 0.045840 | 0.850000 | 0.005799 | 0.002913 |
| Paired uplift run | test | xgboost_t_learner | 50,000 | 0.045840 | 0.850000 | 0.004870 | 0.001984 |

## Behaviour | Aggregates, not a model

Two standard logs in Asia/Shanghai. Action totals are event flags, not unique viewers. The daily trend and weekday/hour heatmap are in the CSV, with counts and rates. The date window applies to these observed logs.

| Summary metric | Value |
|---|---|
| interactions | 1,436,609 |
| long_views | 476,724 |
| long_view_rate | 0.331840 |
| first_date | 2022-04-09 |
| last_date | 2022-05-08 |

| Action flag | Count |
|---|---|
| long_view | 476,724 |
| is_like | 26,546 |
| is_comment | 3,657 |
| is_forward | 1,382 |
| is_follow | 1,543 |
| is_hate | 710 |

Granular source: [artifacts/behaviour/kuairand-behaviour-metrics.json](../artifacts/behaviour/kuairand-behaviour-metrics.json). Weekday 0 = Monday; hours are local.

## Audience | Historical behavior cohorts

K-means uses pre-May-8 profiles; May 8 metrics are for returning viewers only. Training mean long-view rate is a per-viewer average; holdout long-view rate is per interaction. Cohorts are not buyer profiles or cross-dataset identities.

| Training metric | Value |
|---|---|
| Training viewers | 27,057 |
| k | 2 |
| seed | 42 |
| training_probe_rows | 2,000 |
| silhouette | 0.219513 |
| minimum_pairwise_ari | 0.979870 |

| Cohort | Train viewers | Returning viewers | Holdout events | Holdout long views | Holdout long-view rate |
|---|---|---|---|---|---|
| segment-1 | 9,307 | 1,641 | 2,650 | 1,143 | 0.431321 |
| segment-2 | 17,750 | 6,776 | 12,902 | 3,878 | 0.300574 |

| Cohort | Avg events | Avg active days | Avg watch seconds | Mean long-view rate | 00-06 share | 06-12 share | 12-18 share | 18-24 share |
|---|---|---|---|---|---|---|---|---|
| segment-1 | 14.753949 | 6.744279 | 40.112148 | 0.480607 | 0.080802 | 0.203282 | 0.295921 | 0.419994 |
| segment-2 | 72.321859 | 15.702930 | 21.854237 | 0.317828 | 0.091073 | 0.215251 | 0.309281 | 0.384395 |

## Demo readiness | QA, not performance

Last recorded: 2026-12-16T06:30:41+00:00.

| Check | Status |
|---|---|
| Dashboard pages | passed |
| Verified results | passed |
| Prediction and explanation | passed |
| Draft and simulator logic | passed |
| Browser draft, scenario and Reports workflow | not_run |

## Simulator and dynamic values | Not measured performance

No campaign drafts, saved scenarios or simulated values are included. Inputs are budget, CPM, baseline CTR and assumed relative improvement. This tool does not deliver ads.

| Displayed metric | Definition |
|---|---|
| impressions | budget / CPM × 1,000 |
| baseline CTR | supplied assumption |
| scenario CTR | baseline CTR × (1 + assumed relative improvement) |
| clicks | impressions × CTR (fraction) |
| cost per click | budget / clicks |

## Decision evidence addendum

The campaign-decision export is a separate replay with simultaneous uncertainty. Its validation order is 5%, 10%, 20%, 40%. The first allocation uses 2,500 of 50,000 test records. Its simultaneous 95% lower bound is approximately 201.706 extra visits over equal-size random assignment. The planner checks the unrounded bound. The pointwise targeting-policy chart has a separate interval and does not supply this gate. Neither the historical inventory CSV nor the downloadable model CSV contains user planning inputs or recommendations. See the [evidence audit](../docs/EVIDENCE_AUDIT.md).
