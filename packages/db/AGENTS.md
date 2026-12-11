# AGENTS.md: packages/db

Database schema of Kinlore. The root `AGENTS.md` rules apply. This file adds local rules.

## Purpose

This package is the only owner of database DDL.
It contains the Prisma schema and all migrations for schemas `core` and `rag`.
`apps/core` uses the generated Prisma Client. `apps/ai` uses SQLAlchemy Core and does DML only.

## Local rules

1. **All schema changes go here.** No other package creates or alters tables.
2. **Name models and columns by convention.** Models are `PascalCase` singular with `@@map` to `snake_case` plural. Columns use `@map` to `snake_case`.
3. **IDs are UUIDv7.** Generate them in the database.
4. **Write unsupported features as SQL in the migration.** Create the migration with `prisma migrate dev --create-only`, then add the SQL for:
   - the `vector` extension and `vector(N)` columns (`Unsupported("vector(N)")` in the schema),
   - HNSW indexes,
   - generated `tsvector` columns and GIN indexes,
   - RLS policies and `FORCE ROW LEVEL SECURITY`,
   - roles and grants.
5. **Every tenant table** has `workspace_id`, an RLS policy on `current_setting('app.workspace_id')`, and `FORCE ROW LEVEL SECURITY`.
6. **Roles.** `owner` runs migrations. `app_user` (apps/core) and `ai_user` (apps/ai) do not have `BYPASSRLS`. Give `ai_user` read-only access to `core` views only.
7. **Never edit an applied migration.** Add a new migration.
8. **Every migration has a test** in the isolation suite when it adds a tenant table. The test proves that workspace A cannot read workspace B.

## Commands (planned)

| Task                    | Command                                                             |
| ----------------------- | ------------------------------------------------------------------- |
| Create a migration      | `pnpm --filter @kinlore/db migrate:dev --create-only --name <name>` |
| Apply migrations        | `pnpm --filter @kinlore/db migrate:deploy`                          |
| Generate the client     | `pnpm --filter @kinlore/db generate`                                |
| Run the isolation tests | `pnpm --filter @kinlore/db test:isolation`                          |
