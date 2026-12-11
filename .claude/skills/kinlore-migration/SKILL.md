---
name: kinlore-migration
description: Create or change the Kinlore database schema safely with Prisma migrations, pgvector, HNSW, tsvector and Postgres row-level security. Use this skill whenever a task adds, removes or changes a table, column, index, enum, view, role, grant or RLS policy in Kinlore, or touches packages/db, schema.prisma or a migration file — even when the user only says "add a field", "store X", "new entity" or "change the model".
---

# Kinlore database migration

Use this procedure for every schema change in Kinlore.
Read the root `AGENTS.md` (sections 5 and 7) and `packages/db/AGENTS.md` first.

## Why this procedure exists

Kinlore is multi-tenant. Row-level security (RLS) is the last line that stops one workspace from reading another workspace's data.
Prisma cannot express RLS, pgvector, HNSW or `tsvector`. A migration that forgets the hand-written SQL looks correct but leaks data or breaks search.
Two services use the same database. `apps/ai` uses SQLAlchemy Core and does not run migrations. If the schema changes without an update to `apps/ai/src/kinlore_ai/db/`, the AI service fails at runtime.

## Procedure

1. **Decide the owner schema.**
   - `core`: workspaces, members, assets, versions, reviews, comments, tokens, audit, outbox. Owner: `apps/core`.
   - `rag`: chunks, embeddings, ingestion jobs, scan results, quarantine. Owner: `apps/ai`.
   - If the other service must read the table, plan a read-only view. Do not grant write access.

2. **Edit `packages/db/prisma/schema.prisma`.**
   - Model name: `PascalCase` singular. Add `@@map("snake_case_plural")` and `@@schema("core")` or `@@schema("rag")`.
   - Columns: `camelCase` field with `@map("snake_case")`.
   - ID: UUIDv7, generated in the database.
   - Tenant table: add `workspaceId String @map("workspace_id") @db.Uuid` and an index that starts with `workspace_id`.
   - Vector column: `Unsupported("vector(N)")`. N must match the active embedding model.

3. **Create the migration without applying it.**
   ```
   pnpm --filter @kinlore/db migrate:dev --create-only --name <verb_object>
   ```
   Name examples: `add_asset_tags`, `create_rag_chunks`.

4. **Add the SQL that Prisma cannot generate.** Append it to the new `migration.sql`. Use only the blocks that apply. See [SQL blocks](#sql-blocks).

5. **Update the AI service** if a `rag` table or a `core` view that `apps/ai` reads changed. Edit the SQLAlchemy Core table in `apps/ai/src/kinlore_ai/db/`.

6. **Add an isolation test** for each new tenant table. The test proves that a session for workspace A gets zero rows from workspace B. It also proves that an insert with a different `workspace_id` fails.

7. **Apply and verify.**
   ```
   pnpm --filter @kinlore/db migrate:deploy
   pnpm --filter @kinlore/db test:isolation
   uv run --directory apps/ai pytest tests/db
   ```

8. **Update the graph:** `graphify update .`

## SQL blocks

### Tenant table with RLS (mandatory for every tenant table)

```sql
ALTER TABLE core.<table> ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.<table> FORCE ROW LEVEL SECURITY;

CREATE POLICY <table>_workspace_isolation ON core.<table>
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON core.<table> TO app_user;
```

`FORCE` is necessary because the table owner ignores RLS without it.
The second argument `true` makes `current_setting` return NULL when the setting is missing. After a transaction with `set_config(..., true)`, the value is an empty string, so `nullif` turns it into NULL too. Then the policy matches no rows. This fails closed.

### Vector column and HNSW index

```sql
CREATE INDEX <table>_embedding_hnsw ON rag.<table>
  USING hnsw (embedding vector_cosine_ops);
```

Use the distance operator class that matches the retrieval code (cosine by default).

### Full-text search column

```sql
ALTER TABLE rag.<table>
  ADD COLUMN search_tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', unaccent_immutable(coalesce(content, '')))) STORED;

CREATE INDEX <table>_search_tsv_gin ON rag.<table> USING gin (search_tsv);
```

Use the `simple` configuration. Content is multilingual (EN, PT, ES).
`unaccent` is not immutable. Use the `unaccent_immutable` wrapper from the first migration.

### Read-only view for the other service

```sql
CREATE VIEW core.<name>_for_ai AS
  SELECT id, workspace_id, <only the columns apps/ai needs>
  FROM core.<table>;

GRANT SELECT ON core.<name>_for_ai TO ai_user;
```

## Checklist before you finish

- [ ] The model is in the correct schema and follows the naming convention.
- [ ] Each tenant table has `workspace_id`, `ENABLE` and `FORCE ROW LEVEL SECURITY`, a policy and grants.
- [ ] No grant gives `BYPASSRLS` or write access across schemas.
- [ ] Vector dimensions match the embedding model.
- [ ] The isolation test exists and passes.
- [ ] `apps/ai/src/kinlore_ai/db/` matches the new schema.
- [ ] You did not edit an applied migration.
- [ ] If the change breaks a rule in `AGENTS.md`, an ADR records it.
