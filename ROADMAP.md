# Roadmap

Writing standard: ASD-STE100, about 80%. Requirement IDs refer to `docs/PRD.md`.

| Milestone          | Goal                                                   | Status  |
| ------------------ | ------------------------------------------------------ | ------- |
| **M-1: AI slice**  | A working AI demo on GitHub in 3 days                  | Active  |
| **M0: Foundation** | Target architecture: two services, auth, tenancy       | Planned |
| **MVP-demo**       | A complete product for one team, with review and audit | Planned |
| **MVP+**           | Wider input, i18n, provider admin, insights            | Planned |
| **v1**             | Playground, enrichment, integrations                   | Planned |

## M-1: AI slice (3 days)

Scope: `apps/ai`, `apps/web`, `packages/db`, `packages/genui`, `evals/`, `deploy/`. See ADR-0003.

| Day | Deliverables                                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Monorepo scaffold. OpenUI spike (2 hours, AS1). Prisma schema and first migration (pgvector, RLS, `tsvector`). Ingestion: parse, normalize, chunk, embed. Seed script.             |
| 2   | Hybrid search with RRF. MCP server with six tools, prompts and resources, PAT auth. Sandboxed fetcher. Heuristic scan and LLM judge. Retrieval and red-team evaluation runners.    |
| 3   | Web app: login, library, editor, import, tokens. Chat with SSE and OpenUI components. Langfuse traces and feedback. Compose file. README with the evaluation table and a demo GIF. |

Exit criteria: the demo script in `docs/PRD.md` section 7 works. The evaluation table is in the README.

Requirements: A1–A7, S1–S5, M1–M4, X1–X4, O1–O4.

## M0: Foundation

- `apps/core` with NestJS. Move the REST API from `apps/ai` (ADR-0003).
- OAuth 2.1 server with `node-oidc-provider`. MCP token validation (ADR-0016).
- Database roles and grants. Revoke the M-1 grants of `ai_user`.
- gRPC contracts with Buf. Outbox workers (ADR-0006).
- Caddy with TLS.
- CI: isolation tests, schema-drift test, `buf breaking`, DCO check, images on GHCR.

Requirements: M5.

## MVP-demo

- Multi-workspace and members. Roles and reviewer permission.
- Review flow for skills and agents.
- Version history and diff.
- Quarantine review page.
- Audit log page.
- WCAG 2.2 AA audit.
- Documentation site with Starlight.

Requirements: A8, A9, X5–X8, O7.

## MVP+

- PDF and DOCX import.
- WYSIWYG editor with Markdown round trip.
- Asset lint.
- Workspace admin page for provider keys.
- UI in PT-BR and es-419.
- Usage insights.
- Command-line client.

Requirements: A10–A12, O5, O6, O8, O10.

## v1

- Prompt playground (LangGraph) across models.
- LLM enrichment: summaries and tags.
- Skill draft from documents.
- Prompt evaluations with Langfuse datasets.
- Slack integration.
- Extension points through Python entry points.

Requirements: A13, S6, O9, O11.
