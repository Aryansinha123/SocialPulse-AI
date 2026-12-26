# Reproduce and review AdIntel AI

The tracked JSON artifacts are a byte-for-byte snapshot of verified local Colab exports. Each includes a digest-linked manifest. No dataset archives, CSV rows, viewer identifiers, saved drafts, or executed notebook output are included. The serving artifacts are compact logistic coefficients and a separately enabled native JSON XGBoost candidate. Publishing this snapshot is not a deployment.

## Run from a clean Windows clone

Install Git, Python 3.11+ and Node 20.9+ (with npm). From the project root:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-api.lock.txt
npm.cmd --prefix web ci --ignore-scripts
.\start_dashboard.ps1
```

Open http://127.0.0.1:3000/ and use Models & reports or Audience insights. Video predictor uses the installed logistic model and explains the same submitted inputs. To compare against the optional XGBoost candidate, see [candidate setup](XGBOOST_CANDIDATE.md). The dashboard reads installed result pairs. Missing evidence is marked unavailable. No dataset download, Colab login, or fitting is needed to view these results or make a logistic prediction. A fresh setup downloads dependency packages; it does not download datasets. The Next.js server listens on one loopback port and invokes the local Python process without a second web server.

## Notebook and result map

| Notebook | Track | Tracked pair folder under artifacts/ |
|---|---|---|
| [train_engagement_colab_verified.ipynb](../Jupyter%20Notebook/train_engagement_colab_verified.ipynb) | KuaiRand logistic long-view serving and benchmark | engagement |
| [train_engagement_xgboost_colab_drive.ipynb](../Jupyter%20Notebook/train_engagement_xgboost_colab_drive.ipynb) | KuaiRand XGBoost vs paired references | engagement-xgboost |
| [train_engagement_xgboost_serving_colab.ipynb](../Jupyter%20Notebook/train_engagement_xgboost_serving_colab.ipynb) | Optional KuaiRand XGBoost candidate with synthetic parity | candidates/engagement-xgboost |
| [train_engagement_deepfm_colab.ipynb](../Jupyter%20Notebook/train_engagement_deepfm_colab.ipynb) | KuaiRand FM / DeepFM vs paired references | engagement-deepfm |
| [prepare_kuairand_behaviour_colab.ipynb](../Jupyter%20Notebook/prepare_kuairand_behaviour_colab.ipynb) | KuaiRand standard-log aggregates; no fitting | behaviour |
| [train_kuairand_audience_colab.ipynb](../Jupyter%20Notebook/train_kuairand_audience_colab.ipynb) | Historical KuaiRand K-means and returning-viewer check | audience |
| [train_uplift_colab_verified_v2.ipynb](../Jupyter%20Notebook/train_uplift_colab_verified_v2.ipynb) | Recommended corrected Criteo logistic rerun; installed result is earlier repaired export | uplift |
| [train_criteo_xgboost_uplift_colab.ipynb](../Jupyter%20Notebook/train_criteo_xgboost_uplift_colab.ipynb) | Corrected Criteo XGBoost / logistic T-learners | criteo-xgboost-uplift |

Only to rerun a notebook: obtain the official archive linked below, follow [the Colab handoff](../COLAB_HANDOFF.md), and authorize Drive in Colab where required. Do not commit archives, extracted rows, or notebook outputs. Run the importer with `--check` before accepting a new pair. Missing or mismatched files do not become results. Replacing published results requires intentional review; the importer never overwrites a different installed pair.

## Engagement: May 8, 2022 holdout

Standard KuaiRand-Pure interactions. Asia/Shanghai chronological split, 60,000 sampled earlier interactions and 15,581 held-out interactions. Lower log loss and higher ROC-AUC/AP are better. These are offline scores, not model accuracy percentages, campaign CTR or causal effects.

| Experiment/model | Log loss | ROC-AUC | AP |
|---|---:|---:|---:|
| DeepFM run: constant | 0.629366 | 0.500000 | 0.323022 |
| DeepFM run: logistic | 0.598930 | 0.598241 | 0.377990 |
| DeepFM run: FM | 0.597934 | 0.605726 | 0.392057 |
| DeepFM run: DeepFM | 0.592094 | 0.630209 | 0.413701 |
| XGBoost run: XGBoost | 0.591401 | 0.638126 | 0.419393 |

DeepFM improved on its same-run logistic and FM references. The separate XGBoost engagement benchmark had better log loss and ROC-AUC than DeepFM on the compatible protocol. The bundled logistic model remains the live predictor; neither research lab replaces it.

## Causal uplift: corrected Criteo v2.1

Target: visit; treatment: randomized assignment, not realized exposure. The fixed 250,000-row sample uses 162,500 train, 37,500 validation and 50,000 test rows. Compare signed IPW AUUC and Qini within the same run; Qini is AUUC minus expected-random AUUC.

| Split and model | AUUC | Qini |
|---|---:|---:|
| Validation / Expected random | 0.005051 | 0.000000 |
| Validation / Logistic T-learner | 0.011458 | 0.006407 |
| Validation / XGBoost T-learner | 0.012910 | 0.007859 |
| Test / Expected random | 0.002886 | 0.000000 |
| Test / Logistic T-learner | 0.005799 | 0.002913 |
| Test / XGBoost T-learner | 0.004870 | 0.001984 |

XGBoost leads on validation; logistic leads on the untouched test. These are aggregate offline evaluations, not guaranteed effects, individual causal types, or campaign results.

## Behaviour and Audience

- Behaviour: 1,436,609 standard-log interactions and 476,724 long views (33.18%), 2022-04-09 through 2022-05-08 in Asia/Shanghai.
- Audience: 27,057 historical training viewers and 2 cohorts. Returning viewers on May 8 are evaluated without changing earlier assignments. Training stability ARI was 0.980, silhouette 0.220.
- segment-1: 9,307 training viewers; 1,641 observed returning viewers; 43.13% long-view rate across 2,650 held-out interactions.
- segment-2: 17,750 training viewers; 6,776 observed returning viewers; 30.06% long-view rate across 12,902 held-out interactions.

These cohorts are descriptive and exploratory, not purchased interests or selectable advertising populations. KuaiRand and Criteo contain different people and are not linked. The Campaign Simulator uses explicit assumptions, not real ad delivery.

## Dataset attribution and reuse

- Gao et al., *KuaiRand: An Unbiased Sequential Recommendation Dataset with Randomly Exposed Videos* (CIKM 2022), [official archive](https://zenodo.org/records/10439422) and [upstream CC BY-SA 4.0 terms](https://github.com/chongminggao/KuaiRand/blob/main/LICENSE). The files here are project-derived aggregate summaries and logistic coefficients, not the archive.
- Diemert et al., *A Large Scale Benchmark for Uplift Modeling* (2018), [Criteo AI Lab publisher and CC BY-NC-SA 4.0 terms](https://ailab.criteo.com/criteo-uplift-prediction-dataset/) and [corrected v2.1 file](https://huggingface.co/datasets/criteo/criteo-uplift). Criteo artifacts here contain only aggregate evaluation scores. No Criteo weights are included.

Respect each upstream source's attribution, use and redistribution terms when obtaining or reusing its data. The app is a research prototype, not endorsed by the dataset publishers.
