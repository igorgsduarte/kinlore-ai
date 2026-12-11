# Kinlore

**The AI asset registry of your team.** Self-hosted. Open source (AGPL-3.0).

Kinlore stores the prompts, skills, agent definitions and documents of a team in one place.
LLM clients use them through an **MCP server**. **Hybrid RAG search** finds the correct asset.
A **chat with generative UI** answers questions with workspace content.
Imported content passes a **layered prompt-injection defense** before anyone can use it.

> Status: **M-1 (AI slice) in progress.** The specifications are complete. The scaffold builds and its tests pass.
> See [ROADMAP.md](ROADMAP.md).

## Why it is interesting

| Area          | What Kinlore does                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Retrieval     | pgvector HNSW + Postgres full-text search, fused with RRF. Heading-based chunks with metadata. Evaluated with Recall@5 and MRR. |
| MCP           | Six tools, published prompts as MCP prompts, assets as resources, trust-labeled output.                                         |
| Security      | Sandboxed fetcher (SSRF), hidden-text removal, heuristics + LLM judge, quarantine, red-team evaluation.                         |
| Generative UI | OpenUI components with an allow-list as the security boundary.                                                                  |
| Observability | Langfuse traces, managed internal prompts and feedback scores.                                                                  |
| Tenancy       | Postgres row-level security with `FORCE` and isolation tests.                                                                   |

## Evaluation

<!-- BEGIN GENERATED: evals -->

| Metric              | Target   | Result  |
| ------------------- | -------- | ------- |
| Recall@5 (hybrid)   | ≥ 0.85   | pending |
| MRR (hybrid)        | ≥ 0.70   | pending |
| Search p95 latency  | < 500 ms | pending |
| Injection detection | ≥ 90%    | pending |
| False positives     | ≤ 5%     | pending |

<!-- END GENERATED: evals -->

In M-1, `kinlore-eval report` will write this table from versioned result files, and CI will check that the table matches them. See [how we measure](evals/README.md).

## Quick start

Prerequisites: Docker. For development also Node.js 26, pnpm 12, Python 3.13 and uv.

```sh
cp deploy/.env.example deploy/.env   # set the passwords and one LLM API key
docker compose -f deploy/compose.yaml up --build
```

Development:

```sh
pnpm install
uv sync --directory apps/ai
uv run --directory apps/ai kinlore-ai serve   # http://127.0.0.1:8000, MCP at /mcp
pnpm dev                                      # http://localhost:5173
```

No local tools? Use a Codespace. See the [Codespaces guide](docs/codespaces.md).

## Documentation

| Document                                       | Content                                                    |
| ---------------------------------------------- | ---------------------------------------------------------- |
| [PRD](docs/PRD.md)                             | Problem, users, requirements, demo script                  |
| [Architecture](docs/ARCHITECTURE.md)           | Containers, flows, deployment                              |
| [RAG](docs/RAG_SPEC.md)                        | Ingestion, chunking, embeddings, hybrid search, evaluation |
| [MCP](docs/MCP_SPEC.md)                        | Tools, prompts, resources, auth, trust labels              |
| [Data model](docs/DATA_MODEL.md)               | Tables, roles, RLS                                         |
| [API](docs/API_SPEC.md)                        | REST, chat SSE, gRPC                                       |
| [Security](docs/SECURITY.md)                   | Threat model and controls                                  |
| [Repository structure](docs/REPO_STRUCTURE.md) | Folders, tools, versions                                   |
| [ADRs](docs/adr/README.md)                     | Architecture decisions                                     |
| [AGENTS.md](AGENTS.md)                         | Rules for contributors and AI coding agents                |

## License

[AGPL-3.0](LICENSE). Contributions need a DCO sign-off (`git commit -s`).
