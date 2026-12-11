# Retrieval evaluation data

See `docs/RAG_SPEC.md` section 6 and the `kinlore-eval` skill.

| Path            | Content                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `corpus/`       | Public evaluation documents (EN, PT-BR, ES), prompts, skills and agents. Record the source and license of each file. |
| `queries.jsonl` | One labeled query per line: `id`, `query`, `language`, `expected`, `split` (`test` or `dev`). At least 80 queries.   |

Rules:

1. Put at least 60 queries in the `test` split, with at least 20 per language.
2. Report only the `test` split.
3. Do not change the `test` split to fix a failure. Add the new query to the `dev` split.
4. A change to the `test` split changes its hash. The runner then refuses the comparison with the baseline.
