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

M-1 has two phases. Phase A builds the tools first. Phase B adds the UI and connects it to the services.

| Phase                    | Order | Deliverables                                                                                                                                                                                                                   |
| ------------------------ | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A. Tools                 | 1     | Monorepo scaffold. Spikes (AS1, AS2). Prisma schema and first migration (pgvector, RLS, `tsvector`). Ingestion: parse, normalize, scan, chunk, embed. Hybrid search with RRF. Sandboxed fetcher. Heuristic scan and LLM judge. |
| A. Tools                 | 2     | MCP server: transport, PAT auth, read tools. Langfuse traces.                                                                                                                                                                  |
| A. Tools                 | 3     | Assets: REST API for assets, drafts, publish and render. Imports. Search endpoint. MCP write tools, prompts and resources.                                                                                                     |
| A. Tools                 | 4     | Seed script. Compose file for the API and `/mcp`. Retrieval and red-team evaluation runners.                                                                                                                                   |
| B. UI/UX and integration | 5     | Chat graph with SSE. OpenUI components. Web app: login, library, editor, import, tokens, chat. Browser demo test. README with the evaluation table and a demo GIF.                                                             |

Phase A is done when the API and MCP demo test (SL-33) passes and the evaluation runners give results.
Phase B starts after phase A. Do not start phase B work before phase A is done, unless the maintainer tells you to.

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
