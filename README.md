# AdIntel AI | Campaign planning and evidence

See the [project roadmap](roadmap.md) for completed work, the next experiment and the patent research plan.

## Original engagement baseline

This milestone predicts the binary **long_view** label on one standard-recommendation log from KuaiRand-Pure. It does not predict ad click-through rate or treatment effects.

1. Get **KuaiRand-Pure.tar.gz** from the [dataset authors](https://kuairand.com/) ([official archive](https://zenodo.org/records/10439422/files/KuaiRand-Pure.tar.gz)).
2. Put it in **data/raw/kuairand-pure/**. The audit checks the authors' MD5, then streams **log_standard_4_22_to_5_08_pure.csv** without extracting or running code from the archive.
3. From this folder, run **python audit_kuairand.py** to see columns, coverage and label counts.
4. Run **python audit_kuairand.py --baseline** to compare a simple logistic model against the earlier-days positive rate. If scikit-learn is not installed, use a local virtual environment and install the dependency into it, not system-wide.

The most recent labeled calendar day (UTC+08:00, derived from time_ms) is reserved for testing. Earlier dates supply the training rows; logistic regression uses a seeded reservoir of up to 60,000 training rows and tests on the full holdout. Only the video duration, recommendation tab and time of day are features. The current interaction's play time, clicks, likes and other observed outcomes are excluded. The separate random-intervention log is not used. The result is a baseline on one slice, not a whole-dataset or uplift benchmark.


## Dashboard and Colab workflow

Run **.\start_dashboard.ps1** from PowerShell after setting up the dependencies in [the local start guide](ENGAGEMENT_SLICE.md). Open **http://127.0.0.1:3000** and open Models & reports for engagement and uplift. One loopback server serves both reports and the live API; model training runs separately in Colab. The engagement page shows imported held-out results, and the uplift page shows results only after a valid aggregate export is imported.

Use [the verified engagement notebook](Jupyter%20Notebook/train_engagement_colab_verified.ipynb) and [the verified uplift notebook](Jupyter%20Notebook/train_uplift_colab_verified.ipynb). These supersede the original notebook versions, which remain available for reference. Follow [the export handoff](COLAB_HANDOFF.md) to import the matching JSON pairs. Neither the raw datasets nor the model outputs are committed.

## What KuaiRand user features add

- **User attributes:** KuaiRand-Pure's user-feature CSV contains anonymized profile and activity descriptors.
- **Linkage:** Within KuaiRand-Pure, link user features to interactions on user_id. Do not join Criteo to these users.
- **Next experiment:** The current baseline does not use these features. A future experiment should use only attributes available before the interaction, fit transforms on training data, and validate chronologically before evaluating on the untouched holdout.

See the [one-page CSV guide](KuaiRand_Pure_CSV_and_Column_Guide.pdf), the [detailed data dictionary](docs/KuaiRand_Pure_Detailed_Data_Dictionary.pdf), and the [project roadmap](docs/AdIntel_AI_Datasets_and_Model_Roadmap.pdf).


For notebook status, see the [notebook guide](notebooks.md). For the earlier model and architecture reports, see [project reports and interpretation notes](docs/PROJECT_REPORTS.md).

**Historical concept draft:** [User Guide PDF](user.pdf) records earlier interface ideas. It is not verified live or causal evidence. The simulator does not infer measured visits, ROI, or spend savings from CPM or benchmark scores. The verified Criteo comparison uses only the four fixed allocations documented in [the offline policy guide](docs/CRITEO_POLICY_COMPARISON.md).

## Campaign Manager

Open [Campaign Manager](http://127.0.0.1:3000/campaigns#decision) for the [decision workflow](docs/CAMPAIGN_DECISION_ASSISTANT.md). The visit decision requires the validated campaign-decision pair. Drafts remain available without it. See the [route and evidence audit](docs/EVIDENCE_AUDIT.md). After a production build, run `.\.venv\Scripts\python.exe -B test_engagement_slice.py` and `.\.venv\Scripts\python.exe -B -m unittest test_sandbox`. With the audited exports and dashboard running, use `node web/planner.test.mjs 3000`. On Windows with Edge and Node 22, run `node web/journey.test.mjs 3000` from the project root for the isolated browser test.
