# AdIntel AI roadmap

**Updated 26 December 2026** · Marketing decision platform

## Product delivery

[Phase 1 audit, architecture and CSV contracts](docs/CAMPAIGN_PRODUCT.md) define the two independent engines. The research milestones below continue separately. Phase 2 audience import is implemented in Campaign Manager, with account-scoped MongoDB audience records. [Audience Finder](docs/AUDIENCE_FINDER.md) now estimates conversion lift by segment. The next milestone is the incremental budget simulator.

| Phase | Deliverable | Acceptance check |
| --- | --- | --- |
| 1 · Foundation | Source audit, data contracts and decision navigation | Four questions lead to existing tools or an explicit evidence gap. |
| 2 · Campaign import (local) | Start with audience.csv, mapping, preview and campaign storage | Preserve leading zeros, reject duplicate IDs with row numbers, count exclusions and isolate campaigns. A bad upload cannot replace a valid one. |
| 3 · Audience Finder | Add history.csv, conversion benchmark and compatible first-party scoring | Validate against random and no-ad policies on held-out data. Show four estimated groups plus uncertainty. Abstain on incompatible data. |
| 4 · Budget Simulator | Cost, conversion value and spend slider | Reconcile selected counts, incremental conversions, intervals and ROI with the worked example. Never exceed budget. |
| 5 · Content Recommender | Evaluate video types on KuaiRand random exposures and support content.csv | Report held-out performance and coverage by cohort. No cross-dataset user joins. |
| 6 · Fatigue and explanations | Compare engagement and hate by time and frequency | Detect a seeded decline, suppress sparse alerts and explain every recommendation. |
| 7 · Experiment Planner | Power calculation, holdout assignment and outcomes.csv | Reproduce assignments, prevent overlap and recover known lift. Reject incomplete outcomes. |
| 8 · Ad Copilot | Campaign-grounded questions | Reconcile waste estimates to saved evidence and identify missing inputs. |
| 9 · Services | Scoring API, target export, weekly report and drift alerts | Match UI scores, exclude suppressed and holdout IDs, deduplicate reports and flag simulated drift. |
| 10 · Release | End-to-end verification | Test import through measurement, account isolation, deletion, accessibility, mobile layout and failure recovery. |

## Research track

**Current work** — [Stage 2 model reliability audit](docs/STAGE2_RELIABILITY.md) completed. XGBoost passed the three-day retrospective comparison. Evaluate frozen recipes on fresh later data before changing the default predictor. The research phases below describe the separate experiment engine.

**Next research milestone** — When the Policy Sandbox withholds a recommendation, explain exactly why and determine whether a randomized pilot could resolve the decision. Start with the decision rules already in the repository. Keep experimental designs in simulation until their statistical properties have been tested.

## 1. What we have built

| Area | Completed work | Evidence and limits |
| --- | --- | --- |
| Viewing behaviour | KuaiRand-Pure activity, interaction and long-view dashboards | Historical viewing patterns cannot establish the best time to advertise. |
| Engagement | Long-view prediction, feature explanations and four-model comparison | Logistic regression serves predictions. XGBoost leads offline and has an isolated candidate endpoint. |
| Audience analysis | K-means fitted on 27,057 viewers, with two groups and a stability check | Minimum adjusted Rand index was 0.980. Returning viewers had long-view rates of 43.1% and 30.1% on May 8. |
| Causal uplift | Criteo v2.1 visit uplift ranking with logistic and XGBoost T-learners | The logistic T-learner led on 50,000 test records. The outcome was website visits. |
| Policy Sandbox and Campaign Manager | Compare 5%, 10%, 20% and 40% reach against equal-size random targeting. Check affordability, support and simultaneous uncertainty bounds. | The planner requires a validated decision export. The descriptive policy charts alone cannot authorize a recommendation. |
| Planning and reporting | Local campaign drafts, hypothetical scenarios, CSV reports and a Copilot that parses three supported inputs for confirmation | Prices are assumptions. The dashboard never launches ads, spends money or measures live results. |

Keep KuaiRand engagement and Criteo uplift separate. They have no shared user identities or joint exposure histories. A predicted long view cannot establish that an ad caused a visit.

### Offline benchmarks

Engagement models were evaluated on 15,581 held-out interactions. Lower log loss and higher ranking scores are better.

| Model | Log loss | ROC-AUC | Average precision |
| --- | ---: | ---: | ---: |
| Logistic regression, paired comparison | 0.598930 | 0.598241 | 0.377990 |
| XGBoost | **0.591401** | **0.638126** | **0.419393** |
| Factorization Machine | 0.597934 | 0.605726 | 0.392057 |
| DeepFM | 0.592094 | 0.630209 | 0.413701 |

The separate serving logistic run scored 0.598884 log loss, 0.598495 ROC-AUC and 0.378342 average precision.

| Criteo ranking | Test AUUC | Test Qini |
| --- | ---: | ---: |
| Logistic T-learner | **0.005799** | **0.002913** |
| XGBoost T-learner | 0.004870 | 0.001984 |
| Random reference | 0.002886 | 0 by definition |

These are historical ranking metrics. See the [evidence audit](docs/EVIDENCE_AUDIT.md), [model reports](docs/PROJECT_REPORTS.md) and [policy comparison](docs/CRITEO_POLICY_COMPARISON.md).

## 2. The decision we want to improve

The [current planner](docs/CAMPAIGN_DECISION_ASSISTANT.md) takes an INR budget, assumed cost per reached person and minimum extra visits over random targeting. It checks the first affordable allocation in the order fixed on validation data. It cannot switch to another allocation after inspecting test outcomes.

**Worked example** — With ₹50,000 available and an assumed ₹10 per person, the audited 5% allocation reaches 2,500 of 50,000 people for ₹25,000. Its simultaneous 95% lower bound is about 201.706 extra visits over equal-size random targeting. A goal of 250 therefore fails the evidence check. More budget alone leaves the first choice unchanged.

The next version should distinguish three possible actions.

| Finding | Action |
| --- | --- |
| Missing or invalid evidence, or no affordable allocation | Explain what must be fixed. Do not prescribe an experiment for a file or budget problem. |
| Evidence leaves the decision uncertain | Show which measurements could help and whether a feasible pilot exists. |
| Evidence meets the rule | Explain the supported planning decision and its limits. Keep delivery disabled. |

A lower bound below the goal alone cannot distinguish an imprecise estimate from a genuinely weak policy. Never promise that collecting more observations will make a campaign pass.

## 3. Flagship research project — Self-Designing Causal Experiment Engine

**Research question** — Can we reach a reliable campaign decision at lower experimental cost by identifying where competing policies disagree, collecting evidence there and stopping as soon as the decision is sufficiently clear?

### Implementation sequence

| Phase | Build | Completion test |
| --- | --- | --- |
| 1. Diagnose uncertainty | Return a reason, observed value, required value and next action for each decision. Separate budget, invalid exports, sparse treatment or control groups and threshold failures. | Tests cover missing data, exact budget and threshold boundaries, weak support and the worked example. Existing decisions stay unchanged. |
| 2. Map policy disagreement | Compare frozen equal-reach strategies on the same simulated population. Group cases by whether both, neither or only one strategy assigns an ad. | Verify group counts, population weights and equal reach. Identical policies produce zero disagreement. |
| 3. Design a pilot | Generate feasible randomized designs and rank them by expected reduction in decision uncertainty per rupee. | Report assumptions, arm sizes, cost, power and a no-feasible-design result when appropriate. |
| 4. Build a simulator | Generate synthetic populations with known treatment effects, rare visits, harmful effects, varying overlap and changing audience mix. | Reproduce each run from its seed and compare estimates with known population effects. |
| 5. Update evidence and stop | Process randomized batches, update uncertainty and stop for success, futility or budget exhaustion. | Repeated simulations verify error control under interim checks and adaptive sampling. |
| 6. Benchmark | Compare the complete method with simpler designs under identical budgets and error targets. | Publish reproducible results, uncertainty intervals, failure cases and component comparisons. |
| 7. Document the invention | Record the algorithm, architecture, experimental evidence and differences from prior work. | Complete a claim-by-claim comparison and identify which technical contributions remain defensible. |

### First implementation ticket

- [ ] Trace the existing decision rules in [campaign_decision_contract.py](campaign_decision_contract.py) and [campaign_math.mjs](web/app/campaign_math.mjs).
- [ ] Add a structured explanation to the shared planner. Show missing diagnostics as unavailable. Aggregate exports alone cannot establish audience drift or local model disagreement.
- [ ] Add a **Design a Pilot** action for unresolved evidence questions. Initially return the comparison, outcome window and missing design inputs. Withhold numeric sample sizes until power calculations are validated.
- [ ] Extend [planner tests](web/planner.test.mjs) and [sandbox tests](test_sandbox.py). Confirm the same inputs give the same decision in both screens.

### How the proposed algorithm works

1. **Diagnose the uncertainty.** Where data permit, quantify sampling variance, treatment and control coverage, model disagreement and population shifts. Distinguish observed problems from hypotheses.
2. **Locate informative observations.** If two fixed policies agree on 85% of assignments, study whether sampling more heavily from the remaining 15% improves precision. Record selection probabilities, preserve necessary coverage and weight results back to the intended population.
3. **Choose an experiment.** For each feasible experiment E, estimate the following score using simulation.

   `score(E) = (current decision uncertainty − expected uncertainty after E) / expected cost in INR`

   Start by defining uncertainty as the estimated probability of making the wrong threshold decision under a documented simulation model. Reject designs that exceed budget, lack support or fail the predeclared power requirement. Compare model predictions with observed simulation errors.
4. **Reassess after each batch.** Use a validated sequential method such as confidence sequences that account for the sampling design. Report unresolved cases when the budget runs out. Keep the original holdout isolated from adaptation.

**Choose the right comparison.** To measure ad assignment effects, randomize ad versus no ad. To test whether ranking helps, compare the ranking against random targeting at equal reach. Predeclare baseline risk, minimum detectable effect, outcome window, allocation, error rates and costs before calculating sample size.

### Proposed dashboard — Experiment Intelligence

Show the decision and its uncertainty, a breakdown of the blocker, the policy disagreement map, candidate experiments and costs, evidence progress, stopping reason and benchmark results. Clearly distinguish simulations from historical estimates.

## 4. How we will judge success

Compare random allocation, fixed-size A/B tests, stratified sampling and variance-based allocation. Include the current uplift ranking and confidence-bound rule as decision baselines. Repeat the experiments with disagreement sampling, cost optimization and adaptive stopping individually disabled.

| Measure | Desired outcome |
| --- | --- |
| Participants, cost and time per resolved decision | Lower at comparable error rates and resolution rates |
| False approvals and false rejections | Stay within predeclared limits, including near the decision threshold |
| Unresolved decisions | Report separately so abstaining cannot hide errors |
| Incremental policy value | More additional visits at equal reach on independent evaluation data |
| Computational cost | Record runtime, memory and observations processed per update |

Freeze comparisons and acceptance criteria before evaluation. Report negative results and uncertainty across independent runs. No savings or performance improvements have been demonstrated yet.

## 5. Follow-on research, in priority order

| Priority | Direction | First experiment |
| --- | --- | --- |
| 2 | Attention-aware ad fatigue | Simulate repeated exposures, declining response, potential harm and recovery after a pause. |
| 3 | Counterfactual budget recovery | Compare reallocating or withholding spend against a fixed policy at the same budget. Quantify uncertainty in savings. |
| 4 | Audience persuadability drift | Test whether changes in treatment effects can be distinguished from changes in audience composition. |
| 5 | Multi-objective causal digital twin | Simulate trade-offs among incremental visits, cost, fatigue and organic engagement under competing schedules. |

The fatigue study can start with `score(x, k) = uplift(x, k) − λ × fatigue(x, k) − γ × organic engagement loss(x, k)`, where x describes pre-exposure context and k counts exposures. Define comparable units and test sensitivity to both penalty weights. Real validation requires linked pre-exposure behaviour, randomized exposure schedules and subsequent outcomes in the same population. Until then, keep frequency recommendations and recovery curves synthetic.

## 6. Patent and publication plan

**Candidate contribution** — Investigate the precise algorithm that converts a failed evidence check into a targeted, cost-constrained randomized experiment and a statistically valid stopping decision. Document the data structures, sampling rules, updates and measurable technical effects. Novelty and patentability remain open questions.

| Starting point for prior-art review | What to compare |
| --- | --- |
| [US20200387926A1](https://patents.google.com/patent/US20200387926A1/en) | Choosing advertising holdout groups |
| [US20230328314A1](https://patents.google.com/patent/US20230328314A1/en) | Managing advertising fatigue |
| [Imai and Li, 2023](https://imai.fas.harvard.edu/research/indtreat/) | Evaluating targeting rules against equal-size random assignment |
| [Logging Policy Design for Off-Policy Evaluation](https://arxiv.org/abs/2605.15108) | Designing data collection to improve policy evaluation |

Expand the search to adaptive experimental design, active policy comparison and sequential inference. Compare individual patent claims and research methods with each proposed step. Keep dated design notes, pseudocode, diagrams and reproducible benchmarks. Review the evidence with a patent professional before deciding whether to file or publish.

**Working patent title** — A Computer-Implemented System and Method for Adaptive Causal Experiment Generation Through Policy Disagreement Localization and Cost-Constrained Decision Uncertainty Reduction

**Working paper title** — AdIntel AI: Decision-Aware Adaptive Experimentation for Cost-Efficient Causal Advertising Optimization

## 7. Engineering work alongside research

- [ ] Follow the [experiment guide](docs/EXPERIMENTS.md) for a clean dashboard demo. Check prediction, draft saving, missing evidence, planning and CSV export.
- [ ] Evaluate the [XGBoost candidate](docs/XGBOOST_CANDIDATE.md) on a separate validation window, calibration, parity, latency and invalid inputs. Retain logistic regression as the fallback.
- [ ] Check audience stability on additional periods where available. Reproduce Criteo uplift and allocation uncertainty with the [Colab handoff](COLAB_HANDOFF.md). Keep raw records and model outputs out of Git.
- [ ] Consider DCN-v2 after the serving decision. Keep model selection on validation data and preserve the test split for evaluation.
