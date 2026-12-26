# Stage 2A | How much can an advertiser trust a long-view estimate?

Use the predictor to form a video test hypothesis. Its average matched one historical day closely, but individual scores have limited ranking power. The data do not support a promise about a new creative, a target audience or sales.

## What we measured

Run `.\.venv\Scripts\python.exe -B stage2_audit.py` from the project root with Python 3.11+ and the installed archives and exports. The audit checked the KuaiRand MD5, Criteo SHA-256 and nine artifact contracts. It replayed the installed logistic model on May 8 in UTC+08. Log loss reproduced the serving manifest at 0.598884. Brier score was 0.208183. Ten equal-width probability bins gave a weighted absolute calibration gap of 0.80 percentage points. Bin choice affects this statistic.

| May 8 interaction group | Records | Mean prediction | Observed long views |
| --- | ---: | ---: | ---: |
| Full historical evaluation | 15,581 | 32.28% | 32.30% |
| Within predictor duration limits | 15,365 | 32.38% | 32.67% |
| Outside predictor duration limits | 216 | 25.42% | 6.02% |
| 10 to under 30 seconds | 3,468 | 32.24% | 30.56% |
| 30 to under 60 seconds | 2,395 | 31.99% | 35.62% |

Rows overlap. The original benchmark includes inputs the dashboard rejects. Preserve it for reproducibility and evaluate supported durations separately. Ten of fifteen tabs have fewer than 100 interactions each. This reporting cutoff limits small-group interpretation. It does not guarantee reliability above 100. Repeated viewers, one day and different content mixes limit generalization. Duration comparisons cannot determine an optimal video length.

## Dataset and model decisions

- **KuaiRand** has two standard logs, a random log and user, video and aggregate feature tables. The predictor can receive duration, recommendation tab and time. Exclude the same interaction's play time, clicks, likes, follow, comment, sharing and other outcomes. Keep viewer and video IDs out of this comparison. For a later history experiment, compute features strictly before each prediction and measure cold-start coverage. Avoid full-period video statistics and undated profile features until availability is established.
- **Engagement** has a serving logistic model, a separate XGBoost candidate and offline FM and DeepFM results. XGBoost led the earlier comparison with ROC-AUC 0.638126. Check performance across days before changing the default. Do not use May 8 for further tuning.
- **Audience** has two K-means groups with high seed stability but modest separation. Report returning-viewer coverage across more periods before using behavioural descriptions. No buyer identities are available.
- **Criteo** has f0 through f11, randomized assignment, exposure, visit and conversion. Keep visit as the outcome and assignment as treatment. Exclude exposure and outcomes from predictors. XGBoost led validation Qini (0.007859 vs 0.006407) but trailed logistic on test (0.001984 vs 0.002913). Compare paired uncertainty on development splits before exploring more learners. Preserve the validation-frozen allocation and separate policy and decision exports. No KuaiRand joins.
- **Additional data** is unnecessary for this retrospective comparison. Independent campaign observations and randomized comparisons are needed for advertiser-specific claims. Neither dataset establishes repeated-exposure fatigue.

## Stage 2B validation protocol

Open [the Colab notebook](../Jupyter%20Notebook/stage2_engagement_reliability.ipynb). Run in a fresh CPU Colab runtime, authorize Google Drive, and read the existing verified archive at `MyDrive/data/raw/kuairand-pure/KuaiRand-Pure.tar.gz`. Save `stage2-validation.json` from Files. It contains aggregate research metrics only. Do not install it as a serving export.

On May 5, 6 and 7, fit on earlier days only, excluding unsupported durations from both fitting and evaluation. The input check found 13,372, 13,834 and 13,737 labeled rows before duration filtering. Use the same eligible rows for all three methods. These full-history refits differ from the installed sampled models. The days were previously used in historical development, so this is a retrospective stability check.

Advance XGBoost to independent evaluation only if it lowers log loss against logistic and the training-rate baseline on each day and does not increase average daily Brier score. Review calibration by duration and tab, including sparse groups, before promotion. If ranking improves but calibration deteriorates, reserve a separate earlier calibration window. No automatic model switch.

## Stage 2B results

**Advance XGBoost to independent evaluation. Keep the serving model unchanged.** The three retrospective refits cover 40,238 eligible interactions. Each day receives equal weight below.

| Model | Log loss | Brier | ROC-AUC | Average precision | Calibration gap, 10 bins |
| --- | ---: | ---: | ---: | ---: | ---: |
| Training rate | 0.615937 | 0.212384 | 0.500000 | 0.305654 | 1.22 pp |
| Logistic | 0.585273 | 0.202144 | 0.600825 | 0.376532 | 2.01 pp |
| XGBoost | 0.580363 | 0.200027 | 0.634521 | 0.406283 | 1.78 pp |

| Day | Eligible rows | Training rate loss | Logistic loss | XGBoost loss |
| --- | ---: | ---: | ---: | ---: |
| May 5 | 13,226 | 0.61513 | 0.58336 | 0.57948 |
| May 6 | 13,524 | 0.61194 | 0.58147 | 0.57566 |
| May 7 | 13,488 | 0.62074 | 0.59099 | 0.58595 |

For 10 to under 30 seconds, average daily overprediction fell from 5.46 to 2.72 percentage points. For 30 to under 60 seconds, logistic underestimated by 0.62 points while XGBoost overestimated by 1.88 points. Tab 2 underprediction reached 5.78 points on May 6. Nine observed tabs per day had fewer than 100 examples. A lower aggregate error does not justify a guarantee for any creative.

Run `python validate_stage2.py` from the root with the original `stage2-validation.json` and archive. The validator reproduced eligible counts, observed rates and constant metrics, checked subgroup consistency and applied the predeclared rule. Aggregate outputs cannot reproduce fitted predictions, establish uncertainty about the improvement or supply deployable weights.

Next, freeze both training recipes and compare on an untouched later period with the same outcome definition. Report paired uncertainty accounting for repeated viewers and check duration and tab gaps. The inspected May 8 test and earlier training dates cannot provide that independent period. Keep the Criteo visit workflow separate.
