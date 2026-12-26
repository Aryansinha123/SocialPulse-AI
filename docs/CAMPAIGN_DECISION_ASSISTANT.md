# Campaign Decision Assistant | Local research plan

This is a private prototype for planning, not ad delivery, a patent claim, or evidence of effective deployment. It never spends money or recommends individuals.

## What is available now

In Campaign Manager, enter a budget in INR, an assumed cost per reached person (INR), and a whole minimum increase in website visits that would be worthwhile. The assistant uses integer paise. Capacity is floor(budget / reach cost); required spend is the cost per person times the exact tested allocation; unused budget is the difference when affordable. These prices are assumptions, not measured Criteo costs.

Open /campaigns#decision. The older /sandbox bookmark leads here. Copy the editor budget explicitly or enter a separate budget. The visit comparison is independent of the draft strategy, category, duration and cohort note. Enter the minimum relative to equal-size random targeting. Change one input and check again to compare the explanation. Copilot accepts three comma-separated phrases in any order, such as “budget INR [amount], INR [price] per person reached, at least [count] extra website visits”. Replace the brackets. Review the interpreted draft, then confirm to run exactly the manual check. Other objectives, frequency caps, shorthand and unrecognized constraints are rejected.

Only the verified campaign-decision pair enables planning. The separate targeting-policy export supplies descriptive pointwise charts only. In the audited decision run, validation ranks 5%, 10%, 20%, 40% in that order. The first cap uses 2,500 of 50,000 eligible assignments. It is the cheapest, so increasing a sufficient budget cannot change the chosen cap. Its simultaneous 95% lower bound is about 201.706 additional visits versus random. The unrounded value must be positive and at least the requested minimum. Both arms need at least 50 assignments and 5 visits in each split. Insufficient support or missing uncertainty blocks a decision. No test-driven substitution is permitted.

The pilot outline compares randomized ad versus no-ad assignment for visits within a fixed window. Ranking requires a separate equal-cap comparison. Sample size and cost require a validated power calculation, baseline risk, minimum effect, error rates, allocation and price. No such calculator is installed. No approved experiment links pre-exposure behaviour, randomized repeated exposure and outcomes for fatigue analysis.

## Installing or replacing the decision evidence

Open [evaluate_criteo_campaign_decision_colab.ipynb](../Jupyter%20Notebook/evaluate_criteo_campaign_decision_colab.ipynb) for provenance. Training requires separate approval. Keep the following outputs together from the same run:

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
