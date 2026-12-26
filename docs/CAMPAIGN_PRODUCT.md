# AdIntel AI decisions and campaign data

Phase 1 source audit with Phase 2 and [Phase 3 updates](AUDIENCE_FINDER.md)

## Start with a decision

Open a campaign, choose one outcome and window, check data, review the plan, then measure it. Keep the campaign and evidence source visible across all four questions.

| Question | Available today | Planned destination |
| --- | --- | --- |
| Whom should I target? | Audience Finder estimates segment lift from randomized conversion history | Audience Finder with target, skip, suppress and insufficient-evidence counts |
| What should I show? | KuaiRand cohorts and a single video prediction | Content recommendations and Fatigue Guard by supported cohort |
| How much should I spend? | Scenario comparison with assumed costs and rates | Budget slider with incremental conversions, uncertainty and net return |
| Did it work? | No campaign results import | Experiment Planner, frozen assignments and measured lift |

Keep the guide close to planning. Put benchmarks, model comparisons and technical exports under research. Explain This opens the evidence behind an individual decision. Copilot reads the same campaign snapshot.

## What the repository supports

This is an inventory of code and local files. Presence alone does not verify runtime health or reproduce training.

| Capability | State | Evidence and gap |
| --- | --- | --- |
| Campaign workspace and data checks | Partial | web/app/campaign_tools.js and local_tools.js handle drafts and settings. The Python export contracts validate research artifacts. Campaign Manager now maps and validates audience files. Audience Finder accepts randomized history in memory. |
| Audience Finder | Partial | The Criteo gzip contains f0 through f11, treatment, exposure, visit and conversion. The original uplift and policy notebooks produce aggregate visit results. Phase 3 adds an offline conversion benchmark and first-party segment scoring. Local Criteo manifests and metrics contain no deployable per-customer scorer. KuaiRand audience clusters describe viewers only. |
| Budget Simulator | Simulated | web/app/campaign_math.mjs handles hypothetical scenarios. campaign-decision-math.mjs and campaign_decision_contract.py check fixed reach levels, affordability and uncertainty against equal-size random targeting. That difference cannot price the total gain over sending no ads. |
| Content Recommender | Partial | Local logistic and XGBoost serving artifacts support long-view research. The engagement and audience notebooks use standard logs. The local random log contains 1,351 hate events in 1,186,059 rows marked is_rand=1. Random exposure evaluation and category ranking are missing. |
| Fatigue Guard | Missing | The behaviour notebook reads hate signals. No supported repeat-exposure alert or suppression workflow was identified. |
| Explain This and scoring API | Partial | engagement_api/main.py exposes /predict-engagement and /engagement-explanation, plus aggregate research routes. Customer uplift scoring and decision-level reasons are missing. |
| Experiment Planner | Missing | Offline test splits and policy comparisons do not assign campaign holdouts or ingest campaign outcomes. |
| Ad Copilot | Partial | web/app/copilot.mjs parses planning inputs. It cannot attribute wasted spend to customer results today. |
| Exports and monitoring | Partial | Benchmark CSV export exists. Target lists, weekly action reports and drift alerts remain open. Stage 2 reliability is retrospective. |

## Two engines, one plan

1. **Campaign workspace** owns the campaign ID, objective, currency, eligibility rules, decision time, outcome window, file versions and experiment ID. Keep example data separate from customer runs. A failed import leaves the previous valid version intact.
2. **Audience engine** uses Criteo as a benchmark. The separate conversion benchmark is documented in Audience Finder. Use randomized assignment as treatment, including assigned users who never saw an ad. Never train on exposure or post-assignment behavior. For customer scoring require a validated model trained on compatible customer history and a matching feature schema. Without that evidence offer descriptive counts and a randomized pilot.
3. **Content engine** joins KuaiRand video metadata by video_id inside KuaiRand. Verify is_rand, candidate coverage, tags and missing metadata. Define cohorts from prior activity. Reserve later random exposures for evaluation, compare with a supported baseline and account for repeat viewers and unequal assignment probabilities. Restrict claims to supported videos and cohorts. Use duration or verified categories when tags are opaque. Never infer a topic from an unknown code.
4. **Plan builder** combines independent recommendations at campaign level. Only give customer-specific content advice when first-party evidence supports the cohort and creative mapping. Otherwise show KuaiRand suggestions as hypotheses for a creative test. Never join benchmark IDs, map viewer clusters to persuasion groups or multiply engagement by uplift.
5. **Results** records frozen assignments, actual outcomes and spend separately from forecasts. Each action stores source, dataset and model version, comparator, outcome, time window, sample size, interval, reason and next step. Missing evidence stays unavailable. A changed input invalidates dependent results.

## Phase 2 audience import

Save or select a draft in Campaign Manager, open Audience CSV and download the [template](../web/public/audience-template.csv). Review the detected columns, correct any errors and save the preview. Select a campaign to reopen its audience. Deleting the audience keeps the campaign draft.

The importer accepts UTF-8 CSV up to 5 MiB, 50 columns and 50,000 records. IDs are case-sensitive strings up to 128 characters. Segment labels are optional and limited to 80 characters. Only the three mapped fields are retained. Remove identifying data before import. Common contact and outcome headers are rejected. This check cannot identify all sensitive data.

Authenticated users store one current audience per account and campaign in MongoDB; the API revalidates all records and uses the session identity for authorization. Existing account-scoped IndexedDB records migrate only when the server has no audience. Replacing or deleting requires confirmation and a current version. Guest development mode is browser-only. Campaign draft metadata remains browser-local, so reopening a campaign on another device still requires syncing the campaign workspace. Customer scoring is not included.

## CSV contracts (content and outcomes planned)

Use UTF-8 CSV with a header and one campaign per import. Select file role explicitly. IDs are opaque strings with leading zeros preserved. Use pseudonymous IDs, UTC timestamps ending in Z, binary 0 or 1 and decimal money in the campaign currency. Configure the outcome window before import. One assignment per person per experiment.

| File | Required columns | Grain and checks |
| --- | --- | --- |
| audience.csv | customer_id,eligible | One row per candidate. Optional segment and declared pre-decision features. Exclude ineligible rows before ranking or export. |
| history.csv | experiment_id,customer_id,assigned_at,segment,treatment,converted | One mature randomized assignment per experiment and customer. Require documented allocation, both arms and matching pre-assignment features for fitting. |
| content.csv | impression_id,viewer_id,video_id,category,shown_at,long_view,is_hate | One impression per ID. Optional cohort, is_rand and assignment_probability. Require documented randomization for randomized comparisons. Missing hate data disables hate analysis. |
| outcomes.csv | experiment_id,customer_id,converted | One mature outcome per frozen assignment, including non-converters. Recover arm from the assignment ledger. Optional spend per customer. |

Collect budget, cost per targeted person and net value per conversion separately. Require a positive cost, nonnegative budget and value. Treat absent spend as unknown. Incoming audience data alone can support eligibility counts and cost capacity.

Reject duplicate headers or keys, malformed rows, invalid values, unrecognized outcome fields, unexpected identifiers and unmatched experiment IDs. Show row, field and fix without echoing sensitive values. Preview mapped columns, exclusions, arm sizes and missingness before committing. Block measurement on incomplete follow-up or missing assignments. Never turn missing outcomes into zeros. Isolate campaigns by owner, support deletion and neutralize spreadsheet formulas in exports.

## Decision rules and acceptance examples

- **Targeting.** Estimate treated and untreated probabilities. Their difference is estimated uplift. Use validated thresholds for likely persuadables (positive gain), sure things (high baseline, negligible gain), lost causes (low response in both arms) and do not disturb (credible harm). These are uncertain group descriptions. Allow abstention for ambiguous cases. Always honor explicit exclusions.
- **Spend.** Rank eligible, supported candidates by expected incremental value less cost. Cap reach at floor(budget / cost). Sum selected uplift against no advertising. Spend equals reach times cost. ROI equals (extra conversions × net value − spend) / spend. At zero spend show ROI unavailable. Validate the selection policy on held-out randomized data and show uncertainty. For example, 100 people at ₹2 each with mean uplift 0.03 and value ₹100 imply 3 extra conversions, ₹200 spend and 50% estimated ROI.
- **Content.** Compare long-view and hate rates per exposure with support counts and uncertainty. Compare similar audiences and windows at successive frequencies. Withhold sparse alerts. A declining trend suggests testing a rotation, without proving repetition caused the decline.
- **Measurement.** Predefine the outcome, minimum detectable effect, power, allocation and stopping date. Freeze reproducible randomized assignments before export. Keep holdouts out of activation. Compare conversion rates by assigned arm with a confidence interval. For 60/1,000 treated versus 40/1,000 controls, report +2 percentage points and an estimated 20 incremental conversions among those assigned treatment. Show relative lift only with a positive control rate.
- **Reporting.** Answer “Where am I wasting budget?” with the affected segment, spend, comparator and uncertainty. Distinguish predicted losses from measured results. Without reliable cost or outcomes, identify the missing input. Weekly reports reuse the same snapshot. Compare feature distributions and mature performance to versioned reference data. Persistent degradation triggers review before retraining.
