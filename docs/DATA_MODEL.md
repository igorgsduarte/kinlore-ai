# Data model

Status: accepted. Writing standard: ASD-STE100, about 80%.

`packages/db/prisma/schema.prisma` is the source of truth. This document explains it.
Use the `kinlore-migration` skill for every change.

## 1. General rules

| Rule          | Value                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Database      | PostgreSQL 17 with the `vector`, `unaccent` and `pg_trgm` extensions                                                                |
| Schemas       | `core` (owner: `apps/core`), `rag` (owner: `apps/ai`)                                                                               |
| Primary keys  | `id uuid`, UUIDv7, default `uuidv7()` (PostgreSQL 18) or the `uuid_generate_v7()` function from the first migration (PostgreSQL 17) |
| Tenant column | `workspace_id uuid not null` on every tenant table                                                                                  |
| Timestamps    | `created_at`, `updated_at` as `timestamptz`                                                                                         |
| Soft delete   | `deleted_at timestamptz` on `assets` only                                                                                           |
| Enums         | Postgres enums, created by Prisma                                                                                                   |
| JSON          | `jsonb`                                                                                                                             |

## 2. Entity overview

```mermaid
erDiagram
  workspaces ||--o{ members : has
  users ||--o{ members : has
  workspaces ||--o{ assets : contains
  assets ||--o{ asset_versions : has
  asset_versions ||--o{ asset_files : has
  assets ||--o{ drafts : has
  asset_versions ||--o{ reviews : has
  users ||--o{ personal_access_tokens : owns
  workspaces ||--o{ audit_events : logs
  workspaces ||--o{ outbox_events : emits
  asset_versions ||--o{ chunks : "indexed as"
  workspaces ||--o{ ingestion_jobs : runs
  ingestion_jobs ||--o| scan_results : produces
```

## 3. Schema `core`

### 3.1 `workspaces`

| Column                     | Type        | Notes                         |
| -------------------------- | ----------- | ----------------------------- |
| `id`                       | uuid        | PK                            |
| `slug`                     | text        | unique, `^[a-z0-9-]{2,40}$`   |
| `name`                     | text        |                               |
| `settings`                 | jsonb       | default LLM, default language |
| `created_at`, `updated_at` | timestamptz |                               |

`workspaces` is not a tenant table. RLS on it allows a row only when `id = app.workspace_id`.

### 3.2 `users`

| Column                     | Type        | Notes                               |
| -------------------------- | ----------- | ----------------------------------- |
| `id`                       | uuid        | PK                                  |
| `email`                    | citext      | unique                              |
| `display_name`             | text        |                                     |
| `password_hash`            | text        | nullable. M-1 admin only. Argon2id. |
| `created_at`, `updated_at` | timestamptz |                                     |

Global table. Not a tenant table.

### 3.3 `members`

| Column         | Type                                                     | Notes                                 |
| -------------- | -------------------------------------------------------- | ------------------------------------- |
| `workspace_id` | uuid                                                     | FK, part of PK                        |
| `user_id`      | uuid                                                     | FK, part of PK                        |
| `role`         | enum `member_role`: `owner`, `admin`, `editor`, `viewer` |                                       |
| `can_review`   | boolean                                                  | Reviewer permission. Default `false`. |
| `created_at`   | timestamptz                                              |                                       |

### 3.4 `assets`

| Column                                   | Type                                                         | Notes                                   |
| ---------------------------------------- | ------------------------------------------------------------ | --------------------------------------- |
| `id`                                     | uuid                                                         | PK                                      |
| `workspace_id`                           | uuid                                                         | FK                                      |
| `type`                                   | enum `asset_type`: `prompt`, `skill`, `agent`, `document`    |                                         |
| `slug`                                   | text                                                         | unique per `(workspace_id, type, slug)` |
| `title`                                  | text                                                         | from the current version                |
| `description`                            | text                                                         | from the current version                |
| `tags`                                   | text[]                                                       | GIN index                               |
| `current_version`                        | integer                                                      | nullable until first publish            |
| `trust_status`                           | enum `trust_status`: `reviewed`, `unreviewed`, `quarantined` | of the current version                  |
| `created_by`                             | uuid                                                         | FK `users`                              |
| `created_at`, `updated_at`, `deleted_at` | timestamptz                                                  |                                         |

### 3.5 `asset_versions`

Immutable. No `UPDATE` grant for `app_user` except on `review_state`.

| Column         | Type                                                                   | Notes                                         |
| -------------- | ---------------------------------------------------------------------- | --------------------------------------------- |
| `id`           | uuid                                                                   | PK                                            |
| `workspace_id` | uuid                                                                   |                                               |
| `asset_id`     | uuid                                                                   | FK                                            |
| `version`      | integer                                                                | unique per `(asset_id, version)`, starts at 1 |
| `frontmatter`  | jsonb                                                                  | parsed YAML                                   |
| `body`         | text                                                                   | Markdown body                                 |
| `source_type`  | enum `source_type`: `editor`, `upload`, `url`, `mcp`                   |                                               |
| `source_uri`   | text                                                                   | nullable. Original URL for imports.           |
| `content_hash` | text                                                                   | SHA-256 of the normalized content             |
| `review_state` | enum `review_state`: `not_required`, `pending`, `approved`, `rejected` |                                               |
| `published_by` | uuid                                                                   | FK `users`                                    |
| `published_at` | timestamptz                                                            |                                               |

### 3.6 `asset_files`

Supporting files of a skill version. Text only. Never executed.

| Column             | Type | Notes                                            |
| ------------------ | ---- | ------------------------------------------------ |
| `id`               | uuid | PK                                               |
| `workspace_id`     | uuid |                                                  |
| `asset_version_id` | uuid | FK                                               |
| `path`             | text | relative, no `..`, unique per version            |
| `content`          | text | max 200 KB                                       |
| `media_type`       | text | `text/*`, `application/json`, `application/yaml` |

### 3.7 `drafts`

| Column                      | Type                                              | Notes                                            |
| --------------------------- | ------------------------------------------------- | ------------------------------------------------ |
| `id`                        | uuid                                              | PK                                               |
| `workspace_id`              | uuid                                              |                                                  |
| `asset_id`                  | uuid                                              | nullable. Null for a new asset.                  |
| `type`                      | `asset_type`                                      |                                                  |
| `title`                     | text                                              |                                                  |
| `content`                   | text                                              | full Markdown with frontmatter                   |
| `files`                     | jsonb                                             | supporting files for skills: `[{path, content}]` |
| `source_type`, `source_uri` | as in `asset_versions`                            |                                                  |
| `scan_status`               | enum `scan_status`: `pending`, `clean`, `flagged` |                                                  |
| `created_by`                | uuid                                              |                                                  |
| `created_at`, `updated_at`  | timestamptz                                       |                                                  |

### 3.8 `reviews` (MVP-demo)

| Column                                                  | Type                         |
| ------------------------------------------------------- | ---------------------------- |
| `id`, `workspace_id`, `asset_version_id`, `reviewer_id` | uuid                         |
| `decision`                                              | enum: `approved`, `rejected` |
| `comment`                                               | text                         |
| `created_at`                                            | timestamptz                  |

### 3.9 `personal_access_tokens`

| Column                                     | Type        | Notes                          |
| ------------------------------------------ | ----------- | ------------------------------ |
| `id`                                       | uuid        | PK                             |
| `workspace_id`                             | uuid        |                                |
| `user_id`                                  | uuid        |                                |
| `name`                                     | text        |                                |
| `token_hash`                               | text        | SHA-256, unique                |
| `token_suffix`                             | text        | last 4 characters, for display |
| `scopes`                                   | text[]      | `assets:read`, `drafts:write`  |
| `last_used_at`, `expires_at`, `revoked_at` | timestamptz |                                |
| `created_at`                               | timestamptz |                                |

### 3.10 `audit_events`

Append-only. No `UPDATE` or `DELETE` grant.

| Column                     | Type                                                 |
| -------------------------- | ---------------------------------------------------- |
| `id`, `workspace_id`       | uuid                                                 |
| `actor_type`               | enum: `user`, `token`, `system`                      |
| `actor_id`                 | uuid                                                 |
| `action`                   | text, for example `asset.published`, `token.created` |
| `target_type`, `target_id` | text, uuid                                           |
| `metadata`                 | jsonb (never secrets)                                |
| `created_at`               | timestamptz                                          |

### 3.11 `outbox_events` (M0)

| Column                                       | Type                                            | Notes                                                     |
| -------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------- |
| `id`, `workspace_id`                         | uuid                                            |                                                           |
| `type`                                       | text                                            | `version.published`, `asset.deleted`, `reindex.requested` |
| `payload`                                    | jsonb                                           |                                                           |
| `status`                                     | enum: `pending`, `processing`, `done`, `failed` | partial index on `pending`                                |
| `attempts`                                   | integer                                         |                                                           |
| `available_at`, `created_at`, `processed_at` | timestamptz                                     |                                                           |

### 3.12 `provider_credentials` (MVP+)

| Column                     | Type                                                   | Notes                                     |
| -------------------------- | ------------------------------------------------------ | ----------------------------------------- |
| `id`, `workspace_id`       | uuid                                                   |                                           |
| `provider`                 | enum: `xai`, `gemini`, `openai`, `anthropic`, `ollama` |                                           |
| `encrypted_key`            | bytea                                                  | AES-256-GCM with `KINLORE_ENCRYPTION_KEY` |
| `key_suffix`               | text                                                   | last 4 characters                         |
| `default_model`            | text                                                   |                                           |
| `created_at`, `updated_at` | timestamptz                                            |                                           |

## 4. Schema `rag`

### 4.1 `chunks`

| Column                   | Type           | Notes                          |
| ------------------------ | -------------- | ------------------------------ |
| `id`                     | uuid           | PK                             |
| `workspace_id`           | uuid           |                                |
| `asset_id`               | uuid           |                                |
| `asset_version`          | integer        |                                |
| `asset_type`             | `asset_type`   |                                |
| `source_type`            | `source_type`  |                                |
| `source_uri`             | text           |                                |
| `title`                  | text           |                                |
| `heading_path`           | text[]         |                                |
| `chunk_index`            | integer        |                                |
| `char_start`, `char_end` | integer        | offsets in the normalized body |
| `token_count`            | integer        |                                |
| `language`               | text           | ISO 639-1                      |
| `content`                | text           |                                |
| `context_header`         | text           | see `RAG_SPEC.md` section 3.2  |
| `content_hash`           | text           |                                |
| `embedding`              | vector(768)    | dimension of the default model |
| `embedding_model`        | text           |                                |
| `trust_status`           | `trust_status` |                                |
| `search_tsv`             | tsvector       | generated, GIN index           |
| `created_at`             | timestamptz    |                                |

Indexes:

- HNSW on `embedding` with `vector_cosine_ops`.
- GIN on `search_tsv`.
- B-tree on `(workspace_id, asset_id, asset_version, chunk_index)`.

### 4.2 `ingestion_jobs`

| Column                                    | Type                                                           | Notes                  |
| ----------------------------------------- | -------------------------------------------------------------- | ---------------------- |
| `id`, `workspace_id`                      | uuid                                                           |                        |
| `kind`                                    | enum: `index_version`, `import_url`, `reindex`, `delete_asset` |                        |
| `target_id`                               | uuid                                                           | version or draft       |
| `status`                                  | enum: `queued`, `running`, `succeeded`, `failed`               |                        |
| `error`                                   | text                                                           | no secrets, no content |
| `attempts`                                | integer                                                        |                        |
| `created_at`, `started_at`, `finished_at` | timestamptz                                                    |                        |

### 4.3 `scan_results`

| Column               | Type                                         | Notes                       |
| -------------------- | -------------------------------------------- | --------------------------- |
| `id`, `workspace_id` | uuid                                         |                             |
| `target_type`        | enum: `draft`, `asset_version`, `url_import` |                             |
| `target_id`          | uuid                                         |                             |
| `verdict`            | enum: `clean`, `suspicious`, `malicious`     |                             |
| `heuristic_hits`     | jsonb                                        | rule IDs and spans          |
| `judge_score`        | real                                         | nullable                    |
| `judge_model`        | text                                         | nullable                    |
| `reason`             | text                                         | short human-readable reason |
| `created_at`         | timestamptz                                  |                             |

## 5. Database roles

| Role            | Login           | Rights                                                           |
| --------------- | --------------- | ---------------------------------------------------------------- |
| `kinlore_owner` | migrations only | Owns all objects                                                 |
| `app_user`      | `apps/core`     | DML on `core`. No `BYPASSRLS`.                                   |
| `ai_user`       | `apps/ai`       | DML on `rag`. `SELECT` on `core.*_for_ai` views. No `BYPASSRLS`. |

In M-1, `ai_user` also has DML on the `core` tables that the temporary REST API needs. The M0 migration revokes these grants (ADR-0003).

## 6. RLS

Every tenant table has:

```sql
ALTER TABLE <schema>.<table> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <schema>.<table> FORCE ROW LEVEL SECURITY;
CREATE POLICY <table>_workspace_isolation ON <schema>.<table>
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
```

Each request opens a transaction and runs `SELECT set_config('app.workspace_id', :id, true)`.
`apps/core` does this in a Prisma client extension. `apps/ai` does this in its session factory.

Login needs the workspaces of a user before a workspace is selected. RLS on `members` blocks this query.
In M-1, the instance has one workspace (`KINLORE_DEFAULT_WORKSPACE`). In M0, a `SECURITY DEFINER` function `core.user_workspaces(user_id)` returns the memberships of one user only.

The hand-written SQL of the first migration is in `packages/db/prisma/sql/pre.sql` and `post.sql`.

## 7. Views for `apps/ai`

| View                         | Columns                                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `core.assets_for_ai`         | `id`, `workspace_id`, `type`, `slug`, `title`, `description`, `tags`, `current_version`, `trust_status`, `deleted_at` |
| `core.asset_versions_for_ai` | `id`, `workspace_id`, `asset_id`, `version`, `frontmatter`, `body`, `source_type`, `source_uri`, `review_state`       |
| `core.asset_files_for_ai`    | `id`, `workspace_id`, `asset_version_id`, `path`, `content`, `media_type`                                             |
| `core.tokens_for_ai`         | `id`, `workspace_id`, `user_id`, `token_hash`, `scopes`, `expires_at`, `revoked_at`                                   |

Views use `security_invoker = true`, so RLS of the base table applies.
