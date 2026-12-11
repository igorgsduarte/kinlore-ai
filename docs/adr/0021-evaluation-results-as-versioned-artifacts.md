# ADR-0021: Evaluation results as versioned artifacts

Status: Accepted (2026-12-11)

## Context

Kinlore publishes retrieval and red-team numbers in its README. The first plan had about 30 `test` queries and 30 clean samples. With 30 queries, one query changes Recall@5 by about 0.033. With 30 clean samples, two false positives (6.7%) fail the 5% target. Public benchmark reports of other projects also show a second risk: the numbers in a README can differ from the result files that the project publishes, and a reader cannot find the run that produced them.

## Decision

1. **Sample size.** The retrieval `test` split has at least 60 queries, with at least 20 per language. The red-team data has at least 15 payloads per family and at least 100 clean samples, of which at least 50 are hard negatives.
2. **Counts and intervals.** Each rate shows the count, for example "52/60". Retrieval reports a 95% bootstrap interval. Red-team reports a 95% Wilson interval.
3. **Result files.** Each run writes one JSON file with its configuration, its dataset hash and one row per item (`docs/RAG_SPEC.md` section 6.3).
4. **Baseline by reference.** `evals/baseline.json` names one result file per suite. It does not contain loose numbers.
5. **Frozen `test` split.** The result file records the hash of the `test` split. The runner does not compare runs with different hashes.
6. **Generated README.** `kinlore-eval report` writes the README tables from the baseline files. `kinlore-eval report --check` runs in CI.

## Consequences

- Each public number has a source file and a commit.
- The evaluation data is about two times larger. It is split into two tasks: SL-03 (retrieval) and SL-35 (red-team).
- Small changes are reported as noise, not as improvements.
- Result files add some megabytes to the repository over time.

## Alternatives considered

- Keep about 30 queries and report rates only: cheap, but one query looks like a 3-point change.
- Store results outside the repository (Langfuse datasets only): the README numbers have no source in the repository.
- Use a public benchmark only: it does not test Kinlore asset types or the PT-BR and ES mix.
