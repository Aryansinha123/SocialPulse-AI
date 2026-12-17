# Importing Colab results into AdIntel AI

From the engagement export cell, download **engagement-model.json** and **engagement-manifest.json**. From the Criteo export cell, download **criteo-uplift-metrics.json** and **criteo-uplift-manifest.json**. Each pair must come from the same run. Do not edit the JSON or send datasets, notebooks with data outputs, or pickle files.

From the Windows project root, with both files of the relevant pair in one folder:

\`\`\`powershell
python colab_exports.py engagement "C:\path\to\engagement-exports" --check
python colab_exports.py engagement "C:\path\to\engagement-exports"
python colab_exports.py uplift "C:\path\to\uplift-exports" --check
python colab_exports.py uplift "C:\path\to\uplift-exports"
\`\`\`

Imports validate the SHA-256 link and format, never overwrite differing artifacts, and install into ignored local artifacts folders. The checksum verifies that the files match, not who produced them; import your own exports. Refresh the dashboard after importing. The engagement view reports serving readiness, separate from the historical benchmark. The Criteo view reports validation and held-out aggregate results only, not individual uplift predictions.

Follow [ENGAGEMENT_SLICE.md](ENGAGEMENT_SLICE.md) to start the local API and dashboard. This workflow never starts Colab or fits locally.

## XGBoost comparison (optional, separate from the serving model)

Open **train_engagement_xgboost_colab_verified.ipynb** in free CPU Colab and run in order. It verifies the same official archive and compares a fixed XGBoost configuration, logistic and the constant baseline on identical rows in the same run. Do not select hyperparameters based on the test scores.

Send or download **engagement-xgboost-metrics.json** and **engagement-xgboost-manifest.json** from the same run. From the project root, validate/import with **python colab_exports.py engagement-xgboost "$HOME\Downloads" --check** and then run the same command without **--check**. The files go to **artifacts/engagement-xgboost**. Refresh the Engagement report afterward. No weights or individual data are imported, and the serving logistic model is not replaced.

## Next research-only comparisons

- DeepFM engagement: send **engagement-deepfm-metrics.json** and **engagement-deepfm-manifest.json** from the same run. Validate with **python colab_exports.py engagement-deepfm "$HOME\Downloads" --check**. Import by omitting **--check**.
- Criteo XGBoost uplift: send **criteo-xgboost-uplift-metrics.json** and **criteo-xgboost-uplift-manifest.json** from the same run. Use **python colab_exports.py criteo-xgboost-uplift "$HOME\Downloads" --check**, then omit **--check** to import.
- Both appear in Model Intelligence after validation on the updated build. Train in Colab only. Existing model scores and live inference remain unchanged.
