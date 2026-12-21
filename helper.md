# AdIntel AI Helper

## 1. Datasets and why we use them

- **KuaiRand-Pure:** Short-video viewing and interaction logs. We use them to understand how people watch videos, predict whether a view will be a long view, and group viewers with similar watching habits.
- **Criteo Uplift Prediction Dataset (v2.1):** Data from an ad experiment with groups assigned to receive or not receive ads. We use it to estimate whether ads lead to extra website visits compared with not showing the ad.

These are separate experiments. We do not combine the datasets or match people across them.

## 2. What users can do and what they get

| Feature | What the user gets |
| --- | --- |
| Viewing behaviour dashboard | See how people watched short videos: how many interactions were recorded, how often views lasted long, and how viewing habits differ. |
| Engagement prediction | Try a sample viewing scenario and get an estimated chance of a long view. It estimates video engagement, not whether an ad will get a click. |
| Audience Intelligence | Compare groups of viewers with different watching habits. See how large each group is and how often returning viewers watched for longer on a separate test day. |
| Ad impact results | See whether showing ads led to more website visits than not showing them in the historical Criteo experiment. This is not a guarantee for a new campaign. |
| Campaign Decision Assistant and Simulator | Enter a budget, expected reach and a goal. Get a recommendation on whether to plan a campaign, try a small pilot or gather more evidence. Compare what-if scenarios before spending anything. |

**Final output:** A dashboard that helps someone understand viewing behaviour and decide what to test in a campaign. It does not launch ads, spend money or track live campaigns.

## 3. Models we trained and how they scored

### KuaiRand-Pure: Predict a long view

**Purpose:** Estimate the chance that someone will watch a short video long enough to count as a long view. This is a video-engagement prediction, not an ad-click prediction.

| Model | Test log loss (lower is better) | Test ROC-AUC (higher is better) | Test average precision (higher is better) |
| --- | ---: | ---: | ---: |
| Logistic Regression | 0.598930 | 0.598241 | 0.377990 |
| XGBoost | **0.591401** | **0.638126** | **0.419393** |
| Factorization Machine (FM) | 0.597934 | 0.605726 | 0.392057 |
| DeepFM | 0.592094 | 0.630209 | 0.413701 |

All four scores come from the same 15,581-interaction held-out test. XGBoost was best offline; Logistic Regression is still the dashboard default. Log loss measures how well the predicted probabilities fit what happened. ROC-AUC and average precision measure how well the model ranks long views above other views.

### Criteo Uplift v2.1: Estimate extra website visits from ads

**Purpose:** Rank cases by how much assigning an ad might increase the chance of a website visit versus not assigning an ad. This does not measure whether someone clicked the ad.

| Model | Test AUUC | Test Qini |
| --- | ---: | ---: |
| Logistic Regression T-learner | **0.005799** | **0.002913** |
| XGBoost T-learner | 0.004870 | 0.001984 |

Both were evaluated on the same 50,000 held-out records. Higher is better for both metrics; a random ranking had AUUC 0.002886. Logistic Regression ranked estimated ad impact better on this test. These scores are not accuracy percentages.

### KuaiRand-Pure: Group viewers with similar habits

**Model:** K-means clustering, fitted on 27,057 viewers before the test day. **Purpose:** Find viewing-behaviour groups, not predict ad response. It found **two groups**. Silhouette score was **0.220** for separation and minimum pairwise adjusted Rand index was **0.980**, showing the grouping changed little across random starts. Among returning viewers on the separate May 8 holdout, long-view rates were **43.1%** and **30.1%**. Those rates describe the groups; they are not prediction accuracy.

## 4. Project scope, differentiator, and outcome

**Scope:** AdIntel AI is a pre-launch decision-support dashboard for short-video ad planning. It helps a planner understand viewing patterns, review historical evidence of ad impact, and compare campaign scenarios before committing budget. It does not serve ads, manage bids, or report live campaign performance.

**What makes this project different from a reporting-only dashboard:**

- **It separates engagement from incremental impact.** KuaiRand supplies signals about likely long views and distinct viewing habits. The separate Criteo experiment estimates whether assigning an ad drove extra website visits compared with not assigning one. Watching longer is not proof that an ad caused a visit, and the two datasets are not joined.
- **It checks whether patterns hold beyond training.** The engagement models are compared on the same held-out test, and the audience groups are checked on a later day. This makes it clearer which results have been tested and which ideas still need a real campaign experiment.
- **It turns evidence into a planning decision.** Rather than stopping at charts, the planner takes a budget, expected reach, and the minimum extra visits that would make the spend worthwhile. It helps the user decide whether to plan the campaign, run a small pilot, or gather more evidence. What-if results are labelled as estimates based on the inputs, not promises of performance.

**Outcome:** A user can leave the dashboard with a scenario to test, the assumptions behind it, and a measurable success criterion, such as the minimum additional visits needed to justify the budget.

**Where the novelty is:** The contribution is the workflow: bringing behavioural prediction, separate uplift evidence, and budget-based decision support into one dashboard. It is not a new learning algorithm or a claim to outperform existing ad platforms.

## 5. Next five steps

1. **Verify the dashboard end to end.** From a fresh start, open the main pages, run one sample prediction, and save one campaign draft. Check that the charts and numbers match the saved experiment results and that the app handles missing data clearly.
2. **Decide which engagement model to serve by default.** The XGBoost candidate has already passed initial serving checks. Compare it with the current Logistic Regression default on a separate validation window, probability reliability, and response time. Keep Logistic Regression as the fallback and switch only if the gain is worth it.
3. **Test whether the audience groups stay useful.** Check the two groups on more held-out periods where available, and report how many viewers return and how much their behaviour differs. If only one held-out day is available, document that limit. Keep the output at group level, not individual profiles.
4. **Validate the Criteo findings and make them readable.** Reproduce the uplift scores, quantify uncertainty around the estimated extra visits, and check performance at different reach levels. Show this as historical ad-impact evidence rather than an expected result for a new campaign.
5. **Prepare one campaign pilot and the demo handoff.** Build a what-if plan with a fixed budget, a no-ad comparison group, and a minimum number of extra visits that would justify the spend. Document how to reproduce the demo and what the pilot would test. Do not launch ads or spend money as part of the demo.
