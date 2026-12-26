# AdIntel AI | Route and evidence audit

## Consolidation on 26 December 2026

The initial inventory found 15 page routes and 14 sidebar links. The initial consolidation produced six pages. The advertiser guide adds a seventh destination. Legacy paths are temporary redirects in `web/next.config.mjs`. They have no page components or sidebar entries. Service and API routes remain separate.

| Destination | Previous pages | What an advertiser can do |
| --- | --- | --- |
| `/` | `/`, `/dashboard`, preferences from `/settings` | Resume the last saved draft or choose a question. The former roadmap bookmark opens the overview. Project plans live in [roadmap.md](../roadmap.md). |
| `/guide` | New advertiser guide | Review eight questions in one place. Start with the last saved draft, check visit assumptions, estimate a long view and see evidence limits. Changes are temporary. Campaign advisor uses the same visit rule as Campaign Manager. Name and category provide context only. A standalone HTML report captures the displayed assessment, user assumptions and separate viewing evidence. It stays in local downloads unless shared. |
| `/audiences` | `/audiences`, `/behaviour`, activity summary from `/reports` | Inspect training groups, holdout coverage and historical activity. Copy aggregate notes or review a cohort in the campaign editor. |
| `/campaigns` | `/campaigns`, `/targeting`, `/sandbox` | Choose a strategy for an objective, save a draft, check the visit threshold and inspect separate ranked versus random evidence. |
| `/simulator` | `/simulator`, `/analytics` | Compare named hypothetical scenarios, including saved inputs, clicks and CPC. Filter by UTC save date. |
| `/predict` | `/predict`, `/explainability` | Submit one video context. See the model timezone and signed logistic terms for the exact request. Editing an input clears the result. |
| `/models` | `/models`, `/engagement`, `/uplift`, benchmark rankings and export from overview and reports | Compare engagement models by metric and Criteo estimates by split. Review the separate baseline and serving runs, download CSV and check operational status. |

## Evidence and state boundaries

- A cohort link carries only a segment ID. The editor requires a match in the current verified KuaiRand export and an explicit click before adding the note. Save separately. The note never enters the Criteo calculation.
- The [decision check](CAMPAIGN_DECISION_ASSISTANT.md) uses a validation-frozen order and simultaneous lower bounds. The descriptive policy export cannot replace missing decision evidence. A budget failure calls for checking price and reach. An inconclusive threshold leads to a pilot outline.
- Budget, CPM, CTR and relative change are assumptions. Earlier saved scenarios may include defaults. No simulation estimates causal visits. A strategy selection does not train a model or create an audience.
- Current browser keys remain `adintel.campaignDraft.v1`, `adintel.campaigns.v2`, `adintel.simulations.v1` and `adintel.compact`. There is no migration. Use the same browser, hostname and port to see existing saves. The simulator starts from the last saved draft, excluding unsaved edits.
- Browser tests use an isolated Edge profile and test inputs. Python contract tests use temporary fixtures. Neither supplies application results.

## Advisor budget sensitivity

The guide presents a goal, a decision and one next action. The calculation, study limitations, strategies and eight questions expand on demand. Downloads expand all assessment details and omit interactive controls.

The budget check uses the validation order and the assumed price in integer paise. For an unaffordable plan it finds the smallest eligible group. For an affordable plan it considers only groups earlier in the fixed order. It reports the next cost boundary and rounds the maximum affordable price down to a whole paisa. Trying that budget reruns the same decision rule without saving. It never selects a group by comparing held-out visit outcomes. If the first group already fits, more budget alone cannot change the selection. Insufficient evidence disables the price suggestion.

This diagnoses an affordability constraint separately from uncertainty. It cannot predict the outcome of a new experiment or prove a method is novel.

## Verification and remaining gaps

Follow the [local start guide](../ENGAGEMENT_SLICE.md) and [test commands](../README.md#campaign-manager). The browser journey requires installed, validated exports and the logistic model. It covers cohort transfer, save and reload, strategy selection, direct and Copilot decisions, scenario storage, explanation, CSV download, blocked evidence and navigation at 390 pixels. The planner regression uses the current audited Criteo export.

- The application cannot measure advertiser-specific lift, awareness, conversion, revenue, fatigue or optimal timing. A randomized pilot with a defined outcome window and validated power calculation remains necessary.
- Local draft and scenario storage has no cross-device sync. Older assumptions cannot be independently verified. Do not interpret historical system checks or engineering parity tests as advertising evidence.
- The three-input Copilot parses a constrained grammar. It cannot evaluate unsupported objectives. The CSV covers the paired engagement comparison and logistic uplift study only.
- The optional XGBoost candidate needs its own environment and checks. Real ad delivery, billing and individual targeting are outside this workflow.

## Pre-consolidation inventory

The table below preserves the audit findings from before consolidation. Use the route map above for the current application.

| Surface | Source and derivation | Finding and limits |
| --- | --- | --- |
| / and /dashboard | Behaviour totals and long-view fraction, audience training viewers, cluster count and minimum ARI. Engagement metric selector ranks holdout ROC-AUC/AP descending or loss ascending. Uplift ranks test Qini. Health, candidate and /demo-checks supply operational status. | Offline comparisons span separate runs. Removed fixed winner labels. Latest campaign now follows save order. Readiness checks are historical. |
| /behaviour | /behaviour-results, behaviour_contract.py, two KuaiRand standard logs. Total interactions, long views, ratio and date range. Weekday/hour intensity and action bars divide by their respective peaks. | Descriptive, Asia/Shanghai. Activity cannot identify a scheduling effect. |
| /audiences | /audience-results, audience_contract.py. Cluster sizes divided by training viewers, training means, stability and May 8 returning-viewer interactions. | Observed cohort rates only. Missing holdout samples have no rate. No marketable groups. |
| /engagement, /predict, /explainability | /engagement-results for serving logistic evaluation, /engagement-experiment for paired comparison. /metrics in /api/engagement is the earlier baseline. POST /predict-engagement and /api/engagement use engagement_contract.py. /engagement-explanation reports intercept and signed feature terms. | May 8 holdout of 15,581. Historical, serving and paired logistic ROC-AUC round to 0.598636, 0.598495 and 0.598241 respectively. Predictions require user duration, tab and time. Predictor uses browser time, explanation uses UTC+08. No causal effects. |
| /models | /health, /engagement-experiment, /advanced-benchmarks, /uplift-results and isolated /api/engagement-candidate. Loss improvement is relative to the same-run logistic. | FM/DeepFM and XGBoost comparisons are offline. Candidate parity and latency are engineering checks. Serving logistic remains the default. |
| /uplift | /uplift-results for logistic and random, advanced comparison in Models, corrected Criteo v2.1. Qini subtracts expected random AUUC from IPW AUUC. | Keep validation (37,500) separate from test (50,000). Outcome is visits. |
| /targeting and /campaigns | Browser draft, objective, strategy, INR budget, duration, optional verified cohort note and local status. | Fixed oldest-record selection, invented duration and unsupported individual recommendations. Manual and website visits are editable draft categories. No automatic spending or audience matching. |
| Policy charts in Campaigns and Simulator | /criteo-targeting-policy, policy_contract.py. Fixed ranked versus expected random assignments, visit estimates relative to no assignment, pointwise paired intervals and support counts. | Descriptive only. Separate bootstrap run from the planner. |
| /sandbox and Campaign Manager | GET /criteo-campaign-decision via python-bridge.js and stdio_bridge.py, colab_exports.validated, campaign_decision_contract.py and policy_contract.py. See [decision rules](CAMPAIGN_DECISION_ASSISTANT.md). | Incoming page posted to three disallowed routes. Removed runtime registration and unsupported segments, exposure coefficients and individual flips. No pointwise fallback. Missing or incompatible pair disables planning. |
| /simulator and /analytics | Local draft budget or blank, user CPM, CTR and relative change. Impressions = INR budget × 1000 / CPM. Clicks = impressions × CTR fraction. CPC = budget / clicks. Scenario multiplies CTR by one plus relative change. | Removed starting figures. Saved scenarios recompute from assumptions, filtered by UTC date. Older browser saves may contain previous defaults. No live metrics. |
| /reports | Downloadable CSV uses /engagement-experiment holdout and /uplift-results validation and test. Historical summary ranks interaction counts separately from non-null cohort rates. | Removed scheduling and cohort efficiency claims. No joint observations. CSV excludes candidate timing, personal data, planner results and simulations. reports/ADINTEL_DASHBOARD_METRICS.md and its inventory CSV have wider historical coverage. |
| /settings and /roadmap | Local compact preference and static project notes. Roadmap is historical and predates implemented draft storage and CSV downloads. | No outcome data. |

The bridge retains its route lists, concurrency, timeout and size limits. Only matching trusted Colab exports should be installed. Digest and structural validation do not establish experimental validity. The planner uses an in-memory snapshot per page load. Reload after replacing a pair.
