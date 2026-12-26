# AdIntel AI: Project To-Do

Scope: **2 core datasets**, **2 reference baselines**, and separate tracks for engagement and ad-treatment uplift. Four engagement models and two uplift models have verified benchmarks. DCN-v2 would be the fifth engagement model and seventh supervised model; it is not trained. Audience K-means is separate, and Behaviour Analytics is descriptive. Do not join the two populations or compare their metric values directly.

## Completed: data and baseline

- [x] Downloaded checksum-verified **KuaiRand-Pure** for video engagement.
- [x] Downloaded checksum-verified **corrected Criteo Uplift v2.1**; use this release, not the original.
- [x] Audited the KuaiRand-Pure standard log and held out May 8, 2022 (15,581 interactions).
- [x] Ran the engagement logistic baseline: **0.599 log loss** vs **0.629** for the constant training-rate reference.
- [x] Saved the [dataset and model roadmap](docs/AdIntel_AI_Datasets_and_Model_Roadmap.pdf) and [baseline results](baseline-results.json).

## Engagement predictor: end to end

- [x] Installed the fitted logistic model, its preprocessing and input contract, and its digest-linked manifest.
- [x] Added the FastAPI prediction contract and connected the same-origin `POST /api/engagement` route to the Next.js predictor. The output is video long-view probability, not ad CTR.
- [x] Smoke-tested valid and invalid inputs, prediction ranges, offline parity, and agreement with the logistic explanation terms.
- [x] Connected Predict and Model Intelligence on the existing local dashboard. Logistic regression remains the live default.

## Engagement model comparison

- [x] Preserved the chronological test day and used only pre-event duration, recommendation tab and time-of-day inputs. Same-event playback, clicks, likes and other outcomes were excluded from model features.
- [x] Compared logistic regression, FM, XGBoost and DeepFM with their compatible constant-rate references; show log loss, ROC-AUC and AP, with paired runs distinguished.
- [x] Ran the fixed XGBoost Colab experiment and imported its matching benchmark JSONs. On the same 15,581-row holdout, XGBoost scored **0.591401 log loss** and **0.638126 ROC-AUC**.
- [x] Validated the separate native XGBoost serving bundle, including **3/3 exact synthetic parity checks**. The same-input XGBoost comparison is live and opt-in; it does not replace logistic.
- [ ] Before tuning a new engagement model, define a separate chronological validation split from earlier days; leave the May 8 test untouched.
- [ ] Decide whether to promote XGBoost after comparing calibration, model quality, latency and fallback behavior. Keep logistic as the default until approved.
- [ ] Optionally train and evaluate DCN-v2 in Colab against comparable baselines; no DCN-v2 scores exist yet.

## Separate Criteo uplift and targeting

- [x] Created reproducible train, validation and test splits for corrected Criteo v2.1, preserving randomized treatment structure and keeping the test held out.
- [x] Used randomized assignment and website visit outcome with pre-treatment features only, excluding realized exposure and observed outcomes from model inputs.
- [x] Evaluated expected random targeting, logistic T-learner and XGBoost T-learner using AUUC and Qini. Logistic led the 50,000-row held-out test.
- [x] Added a local campaign simulator for hypothetical budget, impressions, clicks and cost per click. It does not show observed ad outcomes.
- [x] Validated and imported the completed offline Criteo targeting-policy pair. Campaign Manager compares ranked and random targeting at the same fixed allocation, with sample support and paired intervals. The validation-highlighted **5%** allocation (2,500 test assignments) estimated **331.5 additional visits** over expected random (paired pointwise 95% interval: **189.1 to 453.8**). This is an offline estimate, not achieved campaign lift.
- [ ] Treat live ad delivery, spend, conversion tracking and measured ROI as out of scope for the current prototype. Do not show these as available or combine KuaiRand cohorts with Criteo audiences.
- [ ] Keep any future ROI or patent-related research separate from the completed offline comparison; no deployment or novelty claim has been established.

- [x] Prepared the local Campaign Decision Assistant: exact budget math, validation-selected pointwise evidence and transparent pilot states.
- [x] Prepared the [simultaneous-bound notebook, import contract and private handoff](docs/CAMPAIGN_DECISION_ASSISTANT.md).
- [ ] Run the new simultaneous-bound notebook in Colab, import the matching pair and verify budget-aware mode on actual outputs.
- [ ] Evaluate the abstention-versus-false-approval research hypothesis independently; no patentability or live campaign claim.

## Dashboard, project files and handoff

- [x] Installed and validated the seven core artifact pairs: serving logistic, engagement XGBoost benchmark, engagement FM/DeepFM benchmark, Criteo logistic uplift, Criteo XGBoost uplift, Behaviour aggregates, and Audience K-means. The opt-in serving bundle and new Criteo targeting-policy pair are separate additions.
- [x] Added descriptive Behaviour analytics and verified exploratory Audience cohorts. Cohorts can be referenced in a local draft but are not real ad audiences.
- [x] Verified six Demo Readiness checks: dashboard pages, verified results, prediction/explanation, simulator math, disposable-browser campaign/simulator flow, and the Reports CSV download.
- [x] Saved the [dashboard metrics inventory](reports/ADINTEL_DASHBOARD_METRICS.md), [full aggregate CSV](reports/adintel_dashboard_metrics.csv), and [dashboard benchmark export](reports/AdIntel-verified-model-metrics.csv).
- [x] Organized the local project into [Jupyter Notebook](Jupyter%20Notebook/), [docs](docs/), and [reports](reports/). The [notebook guide](notebooks.md) and [Criteo policy handoff](docs/CRITEO_POLICY_COMPARISON.md) point to the local notebooks. See the [project roadmap](roadmap.md) for current priorities.
- [x] Verified the adaptive favicon on the live local dashboard.

## Optional later

- [ ] Consider KuaiRand-1K for sequence modeling.
- [ ] Evaluate video category or caption metadata only after checking coverage and pre-event availability.
- [ ] Add sequence or multimodal models only after agreeing a reproducible comparison protocol. Run training in Colab; import validated artifacts and keep raw records out of dashboard exports.
