# Retrieval evaluation data

See `docs/RAG_SPEC.md` section 6 and the `kinlore-eval` skill.

| Path            | Content                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| `corpus/`       | Public evaluation documents (EN, PT-BR, ES), prompts and skills. Record the source and license of each file. |
| `queries.jsonl` | One labeled query per line: `id`, `query`, `language`, `expected`, `split` (`test` or `dev`).                |

Report only the `test` split.
