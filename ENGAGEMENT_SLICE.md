# Run the AdIntel AI engagement slice locally

The API and dashboard run locally; training belongs in Colab. **No model is shipped or trained here.** The displayed benchmark is the previously recorded May 8 holdout (15,581 interactions), not live inference.

## Start the one local service

From the project root in PowerShell:

~~~powershell
.\start_dashboard.ps1
~~~

Open **http://127.0.0.1:3000**. Research at **/models**, planning at **/campaigns**, and prediction at **/predict** share the same listener and live API. The script runs a standard Next.js production build into web/.next and starts Next on loopback. Next invokes the local Python model and metrics handlers through bounded standard input/output, not a second TCP service. Use **-SkipBuild** to reuse a current build or **-Port 3005** for a single alternate port if needed. The project does not expose anything publicly.

For a fresh checkout, create an isolated Python environment with **python -m venv .venv**, install **requirements-api.lock.txt** in it, then run **npm.cmd ci --ignore-scripts** inside **web/**. See [COLAB_HANDOFF.md](COLAB_HANDOFF.md) to import a validated Colab JSON pair.

## Add the Colab artifact only after training in Colab

1. Open [train_engagement_colab_verified.ipynb](Jupyter%20Notebook/train_engagement_colab_verified.ipynb) in Colab. It verifies an existing upload, or can download and verify the official KuaiRand-Pure archive in temporary Colab storage without mounting Google Drive.
2. When you choose to train, run its cells, then download the two JSON exports.
3. Copy **engagement-model.json** and **engagement-manifest.json** into **artifacts/engagement/** (create that directory if missing) and refresh model status. The API checks the exact SHA-256 and validates the model schema. It never loads pickle files.
4. The JSON export contains the feature transform version, the learned coefficients, and its manifest. The Colab notebook verifies the exported predictions against scikit-learn on every held-out row.

## Local checks (no fitting)

Run **.\start_dashboard.ps1 -BuildOnly**, then **.\.venv\Scripts\python.exe -B .\test_engagement_slice.py**. It uses a single temporary listener and isolated handcrafted fixtures, with no fitting or replacement of real exports.

## Launch the prepared updates later

The currently running production dashboard is intentionally unchanged during preparation. When ready to replace it, stop only its existing approved production process and run `PowerShell: .\start_dashboard.ps1` from the project root (or run `.\start_dashboard.ps1` in PowerShell if scripts are enabled). Do not use `-SkipBuild` for the first refresh. The app remains on `http://127.0.0.1:3000/`. Model Intelligence shows pending until the new Colab pairs are validated/imported.

## Demo readiness checklist

Run .\.venv\Scripts\python.exe -B demo_checks.py while the dashboard is on IPv4 localhost:3000, then refresh Overview. HTTP, current artifacts, inference/explanation parity and pure draft/simulator math are read-only checks. The report is local in the ignored .runtime directory.

For browser-only checks, use a fresh disposable browser session: save a test draft with a verified cohort, open Simulator and check the budget carries over, save a hypothetical scenario, find it in Analytics, and download the benchmark CSV in Reports. Do not test against a browser session with real drafts.
