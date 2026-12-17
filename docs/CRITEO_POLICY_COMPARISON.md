# Criteo offline targeting comparison

Campaign Manager compares a logistic T-learner ranking with the expected result of randomly selecting the same number of records. This is a retrospective replay on the corrected Criteo Uplift v2.1 test split, not a live campaign forecast. It does not change campaign drafts, spend money, or use KuaiRand audiences.

## Generate the result pair

Run [evaluate_criteo_targeting_policy_colab.ipynb](../Jupyter%20Notebook/evaluate_criteo_targeting_policy_colab.ipynb) in Colab with the corrected Criteo archive. The notebook verifies archive hashes and the reference split, picks an optional highlight on validation, then reports held-out results at the fixed 5%, 10%, 20%, and 40% allocation levels. Use both files from one run:

- `criteo-targeting-policy-metrics.json`
- `criteo-targeting-policy-manifest.json`

The export contains aggregates only. Keep the archive, original records, and notebook execution outputs out of Git.

## Verify and import

Run from the project root. Replace the placeholder with the folder containing both JSONs, not either file individually.

```powershell
$pair = "PATH_TO_FOLDER_WITH_BOTH_JSONS"
.\.venv\Scripts\python.exe -B colab_exports.py criteo-targeting-policy $pair --check
.\.venv\Scripts\python.exe -B colab_exports.py criteo-targeting-policy $pair
```

The importer verifies checksum-linked bytes, schema, count consistency, split identity, and the reported comparison math. It will not overwrite a different installed export. Open Campaign Manager to view the held-out test comparison or request `GET /criteo-targeting-policy` on the dashboard port. With no verified pair installed, the UI stays pending rather than showing example numbers.

The pointwise 95% interval compares both policies on the same bootstrap draws while holding rankings fixed. It does not cover model training uncertainty, adjust for all allocations, or establish real campaign lift. Inadequately supported allocations do not show estimates.
