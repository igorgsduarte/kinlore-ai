# Architecture

Status: accepted. Writing standard: ASD-STE100, about 80%.

Each section has two parts:

- **M-1 slice**: what the 3-day slice builds.
- **Target**: the architecture from M0. The ADRs in `docs/adr/` record the reasons.

## 1. Context

```mermaid
flowchart LR
  user[Team member<br/>browser] --> web[Kinlore web app]
  llm[LLM client<br/>Claude Code, Cursor, ChatGPT] -- MCP --> kinlore[(Kinlore)]
  web --> kinlore
  kinlore -- LLM and embedding calls --> providers[LLM providers<br/>xAI, Gemini, OpenAI, Anthropic, Ollama]
  kinlore -- traces, prompts, scores --> langfuse[Langfuse]
  kinlore -- sandboxed fetch --> internet[Public web pages]
```

Kinlore has two types of users:

| User       | Interface | Main actions                                                                |
| ---------- | --------- | --------------------------------------------------------------------------- |
| Person     | Web app   | Create, import, review and publish assets. Search. Chat with the workspace. |
| LLM client | MCP       | Search, read assets, render prompts, save drafts.                           |

## 2. Containers

### 2.1 Target

```mermaid
flowchart TB
  caddy[Caddy<br/>TLS, reverse proxy]
  subgraph core[apps/core · NestJS]
    rest[REST /v1]
    oidc[OAuth 2.1 server<br/>node-oidc-provider]
    static[Static web build]
  end
  subgraph ai[apps/ai · Python]
    mcp[MCP server<br/>Streamable HTTP]
    chat[Chat SSE<br/>LangGraph]
    grpc[gRPC server]
    worker[Workers<br/>ingestion, scan, embed]
  end
  pg[(PostgreSQL 17<br/>pgvector<br/>schemas core, rag)]
  caddy --> core
  caddy -- /mcp, /chat --> ai
  core -- gRPC --> grpc
  core -- outbox rows --> pg
  worker -- SKIP LOCKED --> pg
  core --> pg
  ai --> pg
```

| Container   | Owns                                                                                        | Talks to                                      |
| ----------- | ------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `apps/core` | Schema `core`: workspaces, members, assets, versions, reviews, tokens, audit, outbox. Auth. | Postgres, `apps/ai` (gRPC)                    |
| `apps/ai`   | Schema `rag`: chunks, ingestion jobs, scan results. MCP. Chat.                              | Postgres, LLM providers, Langfuse, public web |
| Postgres    | All data                                                                                    | –                                             |
| Caddy       | TLS and routing                                                                             | Both apps                                     |

### 2.2 M-1 slice

```mermaid
flowchart LR
  web[apps/web<br/>Vite dev server or static] -- REST + SSE --> ai[apps/ai<br/>FastAPI + MCP]
  client[LLM client] -- MCP + PAT --> ai
  ai --> pg[(Postgres + pgvector)]
  ai --> lf[Langfuse Cloud]
  ai --> llm[LLM provider]
```

Differences from the target:

| Area       | M-1 slice                                        | Target                                  |
| ---------- | ------------------------------------------------ | --------------------------------------- |
| CRUD API   | Temporary REST in `apps/ai/api/`                 | `apps/core`                             |
| Auth       | One admin user from env, session cookie, one PAT | OAuth 2.1, members, RBAC, PATs          |
| Workspaces | One seeded workspace                             | Many workspaces with RLS                |
| Async work | Inline or a simple job table                     | Outbox with `SKIP LOCKED`               |
| Proxy      | None (local ports)                               | Caddy                                   |
| Review     | Publish without review                           | Reviewer approval for skills and agents |

The M-1 schema already has `workspace_id` on every tenant table. The RLS policies exist from the first migration. This keeps the M0 migration small.

## 3. Communication

| From → to       | Style                              | Use                                                                      |
| --------------- | ---------------------------------- | ------------------------------------------------------------------------ |
| Web → core      | REST `/v1`, JSON                   | CRUD, auth                                                               |
| Web → ai        | SSE through Caddy                  | Chat stream                                                              |
| LLM client → ai | MCP Streamable HTTP                | Tools, prompts, resources                                                |
| Core → ai       | gRPC (`kinlore.ai.v1`)             | Synchronous: search for the web search bar, render preview, scan preview |
| Core → ai       | Outbox row in `core.outbox_events` | Asynchronous: index a new version, delete chunks, re-embed               |
| Ai → core       | Read-only views `core.*_for_ai`    | Asset metadata for retrieval and MCP                                     |

Rules:

1. Do not add a message broker. The outbox is enough for the expected load (one team, thousands of assets).
2. A worker claims outbox rows with `SELECT … FOR UPDATE SKIP LOCKED`. It marks them done in the same transaction as its writes.
3. Each consumer is idempotent. The key is `(event_id)`.

## 4. Main flows

### 4.1 Publish a document and index it

```mermaid
sequenceDiagram
  actor U as User
  participant C as core
  participant DB as Postgres
  participant W as ai worker
  U->>C: POST /v1/workspaces/{id}/assets/{assetId}/publish
  C->>DB: insert asset_version N, insert outbox_event(version.published)
  W->>DB: claim event (SKIP LOCKED)
  W->>W: normalize → scan → chunk → embed
  alt scan flags content
    W->>DB: trust_status = quarantined, scan_result
  else clean
    W->>DB: insert chunks (version N), delete chunks (version N-1)
  end
  W->>DB: mark event done
```

In M-1, the REST publish route in `apps/ai` runs the same pipeline as a background task.

### 4.2 Chat with generative UI

1. The web app sends the message to `POST /v1/workspaces/{workspaceId}/chat` (SSE, `API_SPEC.md` section 3).
2. The LangGraph `chat` graph decides whether to retrieve (section 4.4).
3. Retrieval runs hybrid search with the workspace filter.
4. The LLM writes the answer in OpenUI Lang. The system prompt comes from Langfuse (label `production`), with a local fallback.
5. The server streams the tokens. The web `<Renderer>` renders the components from `@kinlore/genui`.
6. Langfuse receives the trace. The 👍/👎 buttons send a score to the same trace.

### 4.3 MCP search

1. The client sends `tools/call search` with a PAT (M-1) or an OAuth access token (M0).
2. The MCP server resolves the workspace from the token.
3. The server runs hybrid search and returns chunks with trust labels.

### 4.4 LangGraph graphs

Kinlore uses LangGraph only where an LLM makes a decision (`AGENTS.md` section 5, rule 8). Ingestion is plain code (`RAG_SPEC.md` section 2).

| Graph             | Milestone | Module                      | Purpose                                         |
| ----------------- | --------- | --------------------------- | ----------------------------------------------- |
| `chat`            | M-1       | `agents/chat.py`            | Answer questions with workspace content         |
| `injection_judge` | M-1       | `agents/injection_judge.py` | Classify suspicious content (`SECURITY.md` §5)  |
| `playground`      | v1        | `agents/playground.py`      | Run a prompt or an agent definition on models   |
| `enrichment`      | v1        | `agents/enrichment.py`      | Suggest summaries and tags, with human approval |

#### `chat` graph

```mermaid
stateDiagram-v2
  [*] --> route
  route --> retrieve: question needs workspace content
  route --> generate: greeting, follow-up on shown content
  retrieve --> generate: results wrapped in kinlore-content
  retrieve --> generate: no results (answer says so)
  generate --> [*]
```

| Node       | Input                               | Output                                           | Notes                                                                                      |
| ---------- | ----------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `route`    | Messages                            | `needs_retrieval`, search query                  | Small model, structured output. On failure, retrieve (fail safe).                          |
| `retrieve` | Search query, workspace, filters    | Results; emits the `retrieval` SSE event         | Hybrid search (`RAG_SPEC.md` section 5). Never returns quarantined content.                |
| `generate` | Messages, results, model, `ui_mode` | Streamed OpenUI Lang or Markdown; `token` events | `ui_mode` is `openui` or `markdown`, from settings per model. System prompt from Langfuse. |

State: `workspace_id`, `messages`, `model`, `ui_mode`, `query`, `results`, `trace_id`. The graph keeps no state between requests in M-1.

#### `injection_judge` graph

```mermaid
stateDiagram-v2
  [*] --> prepare
  prepare --> judge
  judge --> validate
  validate --> [*]: valid verdict
  validate --> [*]: invalid output → suspicious
```

| Node       | Input                                      | Output                                 | Notes                                                                      |
| ---------- | ------------------------------------------ | -------------------------------------- | -------------------------------------------------------------------------- |
| `prepare`  | Normalized content, heuristic rule matches | Quoted content, truncated to the limit | Content goes inside delimiters as data. The prompt comes from Langfuse.    |
| `judge`    | Prompt, quoted content                     | Raw structured output                  | Small model from `KINLORE_JUDGE_MODEL`.                                    |
| `validate` | Raw output                                 | `ScanVerdict(verdict, score, reason)`  | Invalid or missing output gives `suspicious`, never `clean` (fail closed). |

The combined detector (`security/`) decides when to call this graph: heuristic score above the threshold, or any URL import.

## 5. Data ownership

| Schema | Writer                   | Reader                                              |
| ------ | ------------------------ | --------------------------------------------------- |
| `core` | `apps/core` (`app_user`) | `apps/ai` through `core.*_for_ai` views (`ai_user`) |
| `rag`  | `apps/ai` (`ai_user`)    | `apps/ai` only                                      |

In M-1, `apps/ai` writes to `core` tables through the temporary REST API. This is a known exception. M0 removes it. See ADR-0003.

## 6. Deployment

`deploy/compose.yaml` starts:

| Service    | Image                                                    | Profile    |
| ---------- | -------------------------------------------------------- | ---------- |
| `postgres` | `pgvector/pgvector:pg17`                                 | default    |
| `migrate`  | `@kinlore/db` (runs `prisma migrate deploy`, then exits) | default    |
| `ai`       | `ghcr.io/<owner>/kinlore-ai`                             | default    |
| `web`      | static build served by `ai` in M-1, by `core` from M0    | default    |
| `core`     | `ghcr.io/<owner>/kinlore-core`                           | M0         |
| `caddy`    | `caddy:2`                                                | M0         |
| `ollama`   | `ollama/ollama`                                          | `ollama`   |
| `langfuse` | self-hosted Langfuse                                     | `langfuse` |

The default LLM and Langfuse configuration uses cloud services. Profiles add local versions.

## 7. Quality attributes

| Attribute           | Target                                | How                                             |
| ------------------- | ------------------------------------- | ----------------------------------------------- |
| Tenant isolation    | Zero cross-workspace reads            | RLS with `FORCE`, isolation tests in CI         |
| Search latency      | p95 < 500 ms at about 10k chunks      | HNSW, GIN, one SQL round trip for both searches |
| Retrieval quality   | Recall@5 ≥ 0.85, MRR ≥ 0.70           | Hybrid search, evaluation in CI                 |
| Injection defense   | Detection ≥ 90%, false positives ≤ 5% | Layered defense, red-team evaluation            |
| Time to first value | < 15 minutes                          | One `docker compose up`, seeded demo workspace  |
| Accessibility       | WCAG 2.2 AA                           | shadcn/ui (Radix), axe tests                    |
