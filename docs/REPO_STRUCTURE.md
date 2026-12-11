# Repository structure

Status: accepted for M-1. Writing standard: ASD-STE100, about 80%.

This document defines the folders, the packages, the tools and their versions.
`AGENTS.md` contains the short version. If the two documents disagree, this document is correct. Then update `AGENTS.md`.

## 1. Monorepo layout

Kinlore is one Git repository with two workspaces:

- **pnpm workspace** for TypeScript: `apps/web`, `apps/core`, `packages/*`.
- **uv project** for Python: `apps/ai`.

```
kinlore/
├── apps/
│   ├── web/            @kinlore/web       React app (M-1)
│   ├── core/           @kinlore/core      NestJS core API (M0)
│   └── ai/             kinlore-ai         Python AI service (M-1)
├── packages/
│   ├── db/             @kinlore/db        Prisma schema and migrations (M-1)
│   ├── genui/          @kinlore/genui     OpenUI component library (M-1)
│   ├── proto/          @kinlore/proto     Protobuf contracts (M0)
│   ├── api-client/     @kinlore/api-client  Generated OpenAPI client (M-1)
│   └── config/         @kinlore/config    Shared tsconfig, ESLint, Prettier (M-1)
├── evals/
│   ├── retrieval/      Labeled queries and corpus
│   └── redteam/        Injection payloads and clean set
├── deploy/             compose.yaml, Caddyfile, .env.example
├── docs/               Specifications, ADRs and plans
├── scripts/            Seed and demo utilities
├── graphify-out/       Knowledge graph (commit graph.json only)
├── AGENTS.md           Rules for agents and contributors
├── CLAUDE.md           Imports AGENTS.md and adds Claude Code rules
├── ROADMAP.md          Milestones
├── package.json        Root scripts (pnpm)
└── pnpm-workspace.yaml
```

## 2. Toolchain

| Tool       | Version          | Reason                                                                                        |
| ---------- | ---------------- | --------------------------------------------------------------------------------------------- |
| Node.js    | 26 LTS           | Current LTS line.                                                                             |
| pnpm       | 12               | Workspaces, strict dependency graph. Pinned with `packageManager` in the root `package.json`. |
| TypeScript | 6.0              | `typescript-eslint` does not support 7.x yet. Upgrade when it does.                           |
| Python     | 3.13             | Supported by all AI dependencies.                                                             |
| uv         | 0.13 or later    | Python packages, lockfile, tool install.                                                      |
| PostgreSQL | 17 with pgvector | One database for relational data, vectors and full-text search.                               |
| Docker     | Compose v2       | The only supported way to run the full stack.                                                 |
| Buf        | 1.x              | Protobuf lint, breaking-change check and code generation (M0).                                |
| graphify   | latest           | Knowledge graph of the repository.                                                            |

## 3. Package details

### 3.1 `apps/web`

| Item          | Choice                                     |
| ------------- | ------------------------------------------ |
| Build         | Vite 8, React 19, TypeScript strict        |
| Styles        | Tailwind CSS 4, shadcn/ui                  |
| Routing       | TanStack Router (file-based)               |
| Server state  | TanStack Query                             |
| Generative UI | `@openuidev/react-lang` + `@kinlore/genui` |
| Editor        | CodeMirror 6                               |
| i18n          | i18next                                    |
| Tests         | Vitest, Testing Library, Playwright, axe   |

### 3.2 `apps/ai`

Source root: `apps/ai/src/kinlore_ai/`. Layout: `src` layout, build backend `hatchling`.

| Module           | Responsibility                                                          |
| ---------------- | ----------------------------------------------------------------------- |
| `ingestion/`     | `fetch`, `parse`, `normalize`, `chunk`, `embed`, `pipeline`             |
| `retrieval/`     | Vector search, full-text search, RRF fusion, rerank, neighbor expansion |
| `security/`      | Hidden-text removal, heuristics, trust labels                           |
| `agents/`        | LangGraph graphs: `chat`, `injection_judge`                             |
| `mcp/`           | MCP server, tools, prompts, resources, PAT check                        |
| `api/`           | FastAPI routes: health, chat SSE, M-1 REST                              |
| `providers/`     | Interfaces and implementations for external systems                     |
| `db/`            | SQLAlchemy Core tables and repositories                                 |
| `workers/`       | Outbox and job consumers                                                |
| `observability/` | Logging, OpenTelemetry, Langfuse                                        |
| `settings.py`    | Typed configuration                                                     |
| `cli.py`         | `kinlore-ai` command                                                    |

Console scripts:

| Command             | Function                                     |
| ------------------- | -------------------------------------------- |
| `kinlore-ai serve`  | Starts the HTTP server (FastAPI + MCP).      |
| `kinlore-ai worker` | Starts the job worker.                       |
| `kinlore-ai seed`   | Loads the demo workspace.                    |
| `kinlore-eval`      | Runs the retrieval and red-team evaluations. |

### 3.3 `apps/core` (M0)

NestJS 12. One Nest module for each domain: `auth`, `workspaces`, `members`, `assets`, `versions`, `reviews`, `tokens`, `audit`, `outbox`.
Each module has `*.controller.ts`, `*.service.ts`, `*.module.ts` and `dto/`.
`apps/core` serves the `apps/web` build as static files.

### 3.4 `packages/db`

| Path                   | Content                                                 |
| ---------------------- | ------------------------------------------------------- |
| `prisma/schema.prisma` | Models for schemas `core` and `rag`                     |
| `prisma/migrations/`   | Migrations. Hand-written SQL is part of each migration. |
| `prisma.config.ts`     | Prisma configuration                                    |
| `tests/isolation/`     | RLS isolation tests                                     |

### 3.5 `packages/genui`

| Path                         | Content                                    |
| ---------------------------- | ------------------------------------------ |
| `src/components/<name>/`     | `schema.ts` (Zod) and `<name>.tsx`         |
| `src/actions.ts`             | Allow-listed actions with payload schemas  |
| `src/library.ts`             | `createLibrary` registration               |
| `src/safe-href.ts`           | Link sanitizer                             |
| `scripts/`                   | `prompt:generate` and `prompt:push`        |
| `generated/system-prompt.md` | Local fallback of the OpenUI system prompt |

### 3.6 `packages/proto` (M0)

`kinlore/<service>/v1/*.proto`. Buf generates TypeScript into `packages/proto/gen/ts` and Python into `apps/ai/src/kinlore_ai/gen/`. Do not edit generated code.

### 3.7 `packages/api-client`

`openapi-typescript` generates types from the OpenAPI document. `openapi-fetch` is the runtime.
In M-1 the source is the FastAPI OpenAPI document. From M0 the source is the NestJS OpenAPI document.

## 4. Naming

`AGENTS.md` section 7 is the reference. Additional rules:

- **Folders** use `kebab-case` in TypeScript packages and `snake_case` in Python packages.
- **Test files**: `*.test.ts(x)` next to the source in TypeScript. `tests/test_<module>.py` in Python.
- **Migrations**: `<timestamp>_<verb_object>` (Prisma generates the timestamp).
- **Proto files**: `kinlore/<service>/v1/<service>_service.proto`.
- **i18n keys**: `<feature>.<area>.<item>`, for example `library.filters.type`.

## 5. Root scripts

| Script            | Action                                          |
| ----------------- | ----------------------------------------------- |
| `pnpm dev`        | Starts `apps/web` in development mode.          |
| `pnpm build`      | Builds all TypeScript packages.                 |
| `pnpm lint`       | Runs ESLint in all TypeScript packages.         |
| `pnpm typecheck`  | Runs `tsc --noEmit` in all TypeScript packages. |
| `pnpm test`       | Runs Vitest in all TypeScript packages.         |
| `pnpm db:migrate` | Applies the Prisma migrations.                  |

## 6. Continuous integration

GitHub Actions. One workflow `ci.yaml` with these jobs:

1. `ts`: install, lint, typecheck, test, build.
2. `py`: `uv sync`, Ruff, Pyright, pytest.
3. `db`: start Postgres, apply the migrations, run the isolation tests and the schema-drift test for `apps/ai`.
4. `evals` (on a label or on `main`): retrieval and red-team evaluations. Post the result table.
5. `dco`: check the `Signed-off-by` line on each commit.

Images go to GHCR on a tag `v*`.

## 7. Local development

Run the TypeScript and Python tools on the host. Run Postgres (and optionally Ollama) in Docker.
This gives fast tests and file watching. A Dev Container comes in M0 (epic F0-6).

### 7.1 First setup

1. Install the prerequisites from `AGENTS.md` section 4.
2. Copy `deploy/.env.example` to `deploy/.env`. Set the three `KINLORE_DB_*_PASSWORD` values, `KINLORE_ADMIN_PASSWORD` and `KINLORE_SESSION_SECRET`.
3. Run `pnpm install`.
4. Run `uv sync --directory apps/ai`.
5. Run `docker compose -f deploy/compose.yaml up -d postgres migrate`.

### 7.2 Test database

The isolation tests and the database tests of `apps/ai` use a separate database, `kinlore_test`. They insert test rows.

1. Create it one time: `docker compose -f deploy/compose.yaml exec postgres psql -U kinlore_owner -d kinlore -c "CREATE DATABASE kinlore_test OWNER kinlore_owner"`.
2. Set `KINLORE_TEST_DATABASE_URL=postgresql://kinlore_owner:<password>@localhost:5432/kinlore_test`.
3. Apply the migrations to it: `KINLORE_MIGRATION_DATABASE_URL=$KINLORE_TEST_DATABASE_URL pnpm db:migrate`.
4. Run `pnpm --filter @kinlore/db test:isolation`.

### 7.3 Daily loop

| Task                    | Command                                                                |
| ----------------------- | ---------------------------------------------------------------------- |
| Web app with hot reload | `pnpm dev`                                                             |
| AI service              | `uv run --directory apps/ai kinlore-ai serve`                          |
| All TypeScript checks   | `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`        |
| All Python checks       | In `apps/ai`: `uv run ruff check . && uv run pyright && uv run pytest` |
| Update the graph        | `graphify update .`                                                    |
| Full stack in Docker    | `docker compose -f deploy/compose.yaml up --build`                     |

### 7.4 Docker notes

- The build context is the repository root. `.dockerignore` keeps `node_modules`, `.venv`, caches and `.env` files out of the images. Without it, host `node_modules` breaks the Prisma image.
- Node 25 and later do not include Corepack. Images install the pinned pnpm version with `npm install -g pnpm@<version>`.
- On Windows, keep Docker Desktop on the WSL 2 engine.
