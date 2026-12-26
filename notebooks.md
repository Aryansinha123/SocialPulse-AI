# AdIntel AI notebook guide

Run the labs in Colab only when you need to reproduce or update results. The dashboard consumes verified outputs and does not train models. Keep each metrics file with the manifest from its own run; retain no raw records or notebook cell outputs in Git.

| Notebook | What it does | Current status |
| --- | --- | --- |
| [stage2_engagement_reliability.ipynb](Jupyter%20Notebook/stage2_engagement_reliability.ipynb) | Rolling engagement validation on predictor-supported inputs | [Stage 2 audit](docs/STAGE2_RELIABILITY.md) complete. Colab results checked. Independent evaluation pending. |
| [train_engagement_colab_verified.ipynb](Jupyter%20Notebook/train_engagement_colab_verified.ipynb) | Logistic regression and training-rate reference on KuaiRand-Pure | Verified output installed; logistic regression is the default predictor. |
| [train_engagement_xgboost_colab_drive.ipynb](Jupyter%20Notebook/train_engagement_xgboost_colab_drive.ipynb) | Offline XGBoost comparison with logistic and constant references | Verified benchmark installed. |
| [train_engagement_xgboost_serving_colab.ipynb](Jupyter%20Notebook/train_engagement_xgboost_serving_colab.ipynb) | Export the native model, preprocessing, synthetic fixtures, and manifest | Verified XGBoost serving candidate; available for opt-in comparison, not the default. |
| [train_engagement_deepfm_colab.ipynb](Jupyter%20Notebook/train_engagement_deepfm_colab.ipynb) | Offline FM and DeepFM comparison | Verified paired benchmark installed. |
| [prepare_kuairand_behaviour_colab.ipynb](Jupyter%20Notebook/prepare_kuairand_behaviour_colab.ipynb) | Daily and hour-of-week behaviour aggregates | Verified output installed; no model training. |
| [train_kuairand_audience_colab.ipynb](Jupyter%20Notebook/train_kuairand_audience_colab.ipynb) | Historical K-means cohorts and May 8 returning-viewer check | Verified aggregate output installed; these are exploratory cohorts. |
| [train_uplift_colab_verified_v2.ipynb](Jupyter%20Notebook/train_uplift_colab_verified_v2.ipynb) | Corrected Criteo logistic T-learner and expected random targeting | Preferred rerun; the installed result came from the earlier run with repaired signed-IPW export. |
| [train_criteo_xgboost_uplift_colab.ipynb](Jupyter%20Notebook/train_criteo_xgboost_uplift_colab.ipynb) | Paired XGBoost and logistic T-learners | Verified offline Criteo benchmark installed. |
| [evaluate_criteo_targeting_policy_colab.ipynb](Jupyter%20Notebook/evaluate_criteo_targeting_policy_colab.ipynb) | Compare ranked and random targeting at fixed audience sizes | Verified descriptive policy export installed. |

The original engagement and uplift notebooks are retained for reference; use the verified replacements above. See [Experiments](docs/EXPERIMENTS.md) for reproducibility, [candidate setup](docs/XGBOOST_CANDIDATE.md) for local comparison, and the [Criteo policy handoff](docs/CRITEO_POLICY_COMPARISON.md) for the fixed-size policy workflow.
