# Evaluations

Kinlore publishes its retrieval quality and its injection-detection rate. This folder contains the data, the results and the baseline.

| Path            | Content                                                                   |
| --------------- | ------------------------------------------------------------------------- |
| `retrieval/`    | Corpus and labeled queries. See `docs/RAG_SPEC.md` section 6.             |
| `redteam/`      | Injection payloads and clean samples. See `docs/SECURITY.md` section 5.1. |
| `results/`      | One JSON file per run: `results/<suite>/<YYYYMMDD>-<git-sha>.json`.       |
| `baseline.json` | The path of the accepted result file for each suite.                      |

Every number in the main `README.md` must come from a result file that the baseline names. When the runners exist (M-1), `kinlore-eval report --check` checks this in CI.

## About these numbers

Read the numbers with these limits in mind:

- **The datasets are small.** The retrieval `test` split has about 60 queries. One query changes Recall@5 by about 0.017. Each report shows counts and a 95% interval.
- **The same project wrote the data and the system.** The test author role writes the data before the implementation exists. The `test` split is frozen by hash. This reduces the bias. It does not remove it.
- **The results depend on the configuration.** The embedding model, the chunk settings, the LLM judge and the hardware change the numbers. Each result file records them.
- **The LLM judge is not deterministic across model versions.** The red-team report records the judge model and the agreement between 3 runs.

Compare two runs only when the dataset hash and the hardware are the same, and only one setting changed.
