# Opt-in XGBoost engagement candidate

Logistic regression remains the default at `POST /api/engagement` and supplies Explainable AI. Use Predict → **Compare both models** to send the same inputs to the separate, opt-in candidate. Model Intelligence shows readiness and clearly labels the historical local latency benchmark. The candidate neither sends ads nor estimates campaign uplift.

## Enable from a clean Windows clone

First follow the normal [clean clone setup](EXPERIMENTS.md), including the API and Node dependencies. If the dashboard is already running, stop only the instance you started before relaunching. For the optional runtime, create a separate environment (the verified local runtime used Python 3.13.9):

```powershell
py -3.13 -m venv .venv-xgboost
.\.venv-xgboost\Scripts\python.exe -m pip install -r requirements-xgboost-candidate.txt
$env:ADINTEL_XGBOOST_PYTHON = (Resolve-Path .\.venv-xgboost\Scripts\python.exe).Path
.\start_dashboard.ps1
```

The optional requirements include the pinned API dependencies because the candidate uses the same input validation. Install them into the candidate environment; you normally do not need `ADINTEL_XGBOOST_USER_SITE`. That variable is only for pointing an isolated interpreter to a pre-existing, trusted site-packages directory if needed. No dependencies are installed by the server. Do not set either variable in committed files; leaving the Python variable unset disables the candidate and keeps normal logistic predictions available.

## Verify on the same localhost port

1. Request `GET /api/engagement-candidate`. The first call starts the local Python worker and verifies the bundle and all three synthetic parity fixtures. Expect `state: ready` and `prediction_parity.samples: 3`; without opt-in configuration the state is `disabled`.
2. In Predict, use **Compare both models**. The live default is labeled logistic regression; the XGBoost score is the candidate. Inputs are exactly `duration_ms`, `tab` and `time_ms`. The worker communicates over bounded standard I/O; it does not open a second port.
3. Keep offline quality, fixture parity and online latency separate. The benchmark displayed in the UI is from an earlier isolated run of 60 warm requests per model on one laptop, not a timing measurement on your current system. Startup is separate.

The tracked four-file bundle is pinned by the serving manifest SHA-256. It contains a native XGBoost tree model (not pickle), preprocessing metadata, three synthetic input/output fixtures, and an aggregate benchmark manifest. Its checksum-linked bytes must not be reformatted. It contains no datasets or individual records. The model was exported by [the serving Colab notebook](../Jupyter%20Notebook/train_engagement_xgboost_serving_colab.ipynb). No Colab login, dataset download or training is needed to use the bundled candidate.

See [the targeting comparison and next steps](AdIntel_AI_Targeting_Comparison_Next_Steps.pdf) for the separate proposed Criteo replay. The PDF describes the release gate; passing fixture parity alone is not approval to promote the candidate, and the top-k targeting replay is still unimplemented.
