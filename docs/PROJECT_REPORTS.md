# Reading the project snapshots

- [Model Performance & Notebook Report](AdIntel_AI_Model_Performance_Report.pdf): offline benchmark inventory from before the opt-in XGBoost serving candidate. The logistic row displays the paired benchmark, not the exact score of the separately exported live logistic model. Use [Experiments](EXPERIMENTS.md) and the [dashboard metrics inventory](../reports/ADINTEL_DASHBOARD_METRICS.md) for the precise run distinctions.
- [Project Progress & Architecture Summary](../progress.pdf): historical project overview. The Performance Analytics and AI Targeting descriptions are broader than the implementation. The prototype does not receive live campaign outcomes, calculate verified campaign ROAS or conversions, or give campaign-specific causal recommendations. Analytics currently uses hypothetical saved simulation scenarios; Criteo measures randomized ad assignment, not observed exposure. The live default is logistic, with XGBoost available as an explicitly enabled comparison; see [candidate setup](XGBOOST_CANDIDATE.md).

Neither report contains live advertising results.
