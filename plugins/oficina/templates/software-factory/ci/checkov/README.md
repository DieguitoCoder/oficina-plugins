# Checkov baseline (IaC profiles only)

Copy this folder to `.ci/checkov/` when the project has Terraform/IaC.

- Run Checkov in CI on the IaC folder; failed checks block the merge.
- A check can only be skipped through a **baseline entry with a written justification**
  (`.ci/checkov/baseline.md` or inline `#checkov:skip=CKV_XXX_N: reason`), reviewed by Lens and Aegis.
- Keep the baseline small and dated; review it at every sprint close.
- IaC changes go in their own PR, never inside a business story.
