# Evaluation results

`kinlore-eval` writes one JSON file per run in `retrieval/` or `redteam/`. `docs/RAG_SPEC.md` section 6.3 gives the format.

Commit a result file only when `evals/baseline.json` names it, or when a pull request report links to it.
Never edit a result file by hand. Run the evaluation again.
