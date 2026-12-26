# Audience Finder

In Campaign Manager save a draft and an [audience](../web/public/audience-template.csv) with eligible, labelled segments. Open Audience Finder and select a [history file](../web/public/history-template.csv). The template illustrates the format and intentionally has too few rows to recommend spending.

Use one experiment, a common conversion definition and a completed 1–365 day window. Provide one unique pseudonymous customer per row, a UTC timestamp to the second, a segment defined before assignment, treatment (1 assigned ads, 0 holdout) and converted (0 or 1). Include everyone assigned, even when no impression arrived. The history limit is 5 MiB and 50,000 rows. The browser checks format and maturity. You must establish randomization, complete follow-up and comparability of the offer and population independently. History and results remain in the current tab. Reload or switch campaigns to clear them.

## How decisions work

The first-party model estimates two conversion probabilities for each exact segment label using randomized arm means. It never joins customer IDs to Criteo. Exclusions override all advice. Segment averages cannot determine an individual's causal type.

For m matching segments use log(4m/0.05) as L. With n0 holdouts and n1 assigned ads, bound lift with radius sqrt(L × (1/n0 + 1/n1) / 2) and baseline with sqrt(L / (2n0)). These conservative Hoeffding bounds cover the family of fixed segment estimates simultaneously at least 95% under independent bounded outcomes. They do not account for repeated exploration, clustered assignments, shifting offers or future population change.

- Require 50 people per arm as a minimum. Missing, unmatched or weak evidence gives Wait.
- Target if the lift interval is entirely positive. Suppress if entirely negative.
- When the interval crosses or touches zero and fits within ±3 percentage points, skip if the baseline lower bound reaches 50% or its upper bound is at most 10%. These thresholds are planning defaults. They are not optimized for profitability.
- Multiply target segment lift and interval endpoints by eligible counts and sum. The result estimates extra conversions versus no ads if effects transfer. Validate on a fresh randomized campaign before scaling. The customer policy has no independent prospective validation.

## Reproduce the separate Criteo benchmark

Run `python -B train_conversion.py` from the repository root with pandas, NumPy and scikit-learn. The script reads the local v2.1 gzip, samples 32% of rows with a fixed seed and randomly splits that sample in half. It fits separate control and treatment classifiers for each method using only f0 through f11. The label is conversion. Exposure and visit are excluded. Only [aggregate results](../web/app/campaigns/conversion-benchmark.json) are retained.

On 2,237,610 held-out records (6,549 conversions), rank by predicted probability difference and select the top fifth. Compare mean weighted conversions in the treatment and holdout arms. Weight by selection for the no-ad comparison and selection minus 0.2 for random reach. Approximate pointwise 95% intervals use arm sample variances and condition on the fitted policy. The random split does not test future drift.

| Method | Increment per 100,000 candidates vs no ads | vs random 20% | Factual log loss |
| --- | --- | --- | --- |
| Logistic | 112.89 (97.75–128.02) | 88.18 (75.99–100.37) | 0.0126731 |
| Boosted trees | 88.85 (75.23–102.48) | 64.15 (53.08–75.22) | 0.0140802 |

These figures describe this benchmark sample only. No comparison establishes that one fitted method significantly beats the other.

