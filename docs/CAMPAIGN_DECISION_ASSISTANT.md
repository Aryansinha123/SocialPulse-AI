# Campaign Decision Assistant | Local research plan

This is a private prototype for planning, not ad delivery, a patent claim, or evidence of effective deployment. It never spends money or recommends individuals.

## What is available now

In Campaign Manager, enter a budget in INR, an assumed cost per reached person (INR), and a whole minimum increase in website visits that would be worthwhile. The assistant uses integer paise. Capacity is floor(budget / reach cost); required spend is the cost per person times the exact tested allocation; unused budget is the difference when affordable. These prices are assumptions, not measured Criteo costs.

The installed Criteo export gives one recommendation-eligible allocation: 5% selected on validation, 2,500 assignments in the held-out test. Ranked versus expected random produced an estimated +331.5 visits (pointwise paired 95% interval +189.1 to +453.8), with 2,183 treated and 317 control in the ranked selection. That interval applies to this fixed allocation and frozen model, not to choosing several allocations after seeing the test. Other affordable caps are exploratory. Unaffordable and unsupported plans do not extrapolate. A pilot is suggested where the evidence cannot resolve the threshold.

## Pending Colab step: simultaneous-bound decision mode

Open [evaluate_criteo_campaign_decision_colab.ipynb](../Jupyter%20Notebook/evaluate_criteo_campaign_decision_colab.ipynb) in Colab and run it against the corrected Criteo archive. Keep the following outputs together from the same run:

- `criteo-campaign-decision-metrics.json`
- `criteo-campaign-decision-manifest.json`

The validator checks the digest, corrected data and split, predeclared 5/10/20/40% family, validation-only ordering, support, and finite/consistent simultaneous lower bounds. Once both files exist, substitute the folder containing them:

```powershell
.\.venv\Scripts\python.exe -B colab_exports.py criteo-campaign-decision "<export-folder>" --check
.\.venv\Scripts\python.exe -B colab_exports.py criteo-campaign-decision "<export-folder>"
```

The application filters the validation-frozen order by budget and considers the first affordable cap. Its held-out simultaneous lower bound is the threshold gate. It does not skip to a different cap after reading test results. An invalid or missing new export cannot supply multi-cap recommendations. The existing fixed-cap evidence is separate.

## Research hypothesis and guardrails

Test whether a validation-frozen, uncertainty-aware gate reduces unsupported positive decisions versus a point-estimate-only gate at the same budget and visit threshold. Measure false approvals, abstention rate, and verified incremental visits on independent evaluation runs; report trade-offs rather than assuming improvement. Existing policy-learning and risk-aware decision methods are relevant prior work, so this is an evaluation hypothesis, not an inventiveness or patentability claim.

No KuaiRand–Criteo joins, person-level scores, live lift claims, or extrapolated pilot counts. A pilot requires a preregistered outcome window, equal-cost randomized comparison and a separate power analysis with suitable inputs.
