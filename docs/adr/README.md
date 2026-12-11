# Architecture Decision Records

| ADR                                                         | Title                                                                  | Status   |
| ----------------------------------------------------------- | ---------------------------------------------------------------------- | -------- |
| [0001](0001-record-architecture-decisions.md)               | Record architecture decisions                                          | Accepted |
| [0002](0002-two-services-nestjs-and-python.md)              | Two services: NestJS core API and Python AI service                    | Accepted |
| [0003](0003-ai-slice-first.md)                              | Build the AI slice first (M-1)                                         | Accepted |
| [0004](0004-prisma-owns-ddl.md)                             | Prisma owns all database DDL                                           | Accepted |
| [0005](0005-postgres-rls-tenancy.md)                        | Tenant isolation with Postgres row-level security                      | Accepted |
| [0006](0006-grpc-and-outbox.md)                             | gRPC for synchronous calls and a Postgres outbox for asynchronous work | Accepted |
| [0007](0007-hybrid-search-rrf.md)                           | Hybrid search with Reciprocal Rank Fusion                              | Accepted |
| [0008](0008-local-multilingual-embeddings.md)               | Local multilingual embedding model behind an interface                 | Accepted |
| [0009](0009-heading-based-chunking.md)                      | Heading-based chunking with metadata and contextual headers            | Accepted |
| [0010](0010-mcp-in-ai-service.md)                           | MCP server in the AI service with Streamable HTTP                      | Accepted |
| [0011](0011-openui-generative-ui.md)                        | Generative UI in the chat with OpenUI                                  | Accepted |
| [0012](0012-langfuse-observability.md)                      | Langfuse for traces, internal prompts and evaluations                  | Accepted |
| [0013](0013-layered-injection-defense.md)                   | Layered prompt-injection defense                                       | Accepted |
| [0014](0014-asset-format-markdown-frontmatter.md)           | Assets as Markdown with YAML frontmatter                               | Accepted |
| [0015](0015-agpl-license.md)                                | License under AGPL-3.0                                                 | Accepted |
| [0016](0016-auth-oauth21-and-pats.md)                       | OAuth 2.1 server in the core API, with PATs                            | Accepted |
| [0017](0017-test-first-separate-roles.md)                   | Test-first workflow with separate agent roles                          | Accepted |
| [0018](0018-english-and-simplified-technical-english.md)    | English only, with Simplified Technical English for documentation      | Accepted |
| [0019](0019-core-serves-web-caddy-edge.md)                  | The core API serves the web app, with Caddy at the edge                | Accepted |
| [0020](0020-security-boundaries-and-threat-model-upkeep.md) | Security boundaries, filters and threat-model upkeep                   | Accepted |
| [0021](0021-evaluation-results-as-versioned-artifacts.md)   | Evaluation results as versioned artifacts                              | Accepted |
