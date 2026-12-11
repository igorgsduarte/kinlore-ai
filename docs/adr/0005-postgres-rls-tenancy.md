# ADR-0005: Tenant isolation with Postgres row-level security

Status: Accepted (2026-12-10)

## Context

Kinlore is multi-workspace. A missing `WHERE workspace_id = …` in application code would leak data. Application checks alone are not enough for a project that claims production quality.

## Decision

Every tenant table has `workspace_id`, `ENABLE` and `FORCE ROW LEVEL SECURITY` and a policy on `current_setting('app.workspace_id', true)`. Each transaction sets the value. Application roles `app_user` and `ai_user` do not own tables and do not have `BYPASSRLS`. CI runs isolation tests for each tenant table.

## Consequences

- A query without the setting returns no rows (fail closed).
- Every database call must run inside a transaction that sets the workspace.
- Connection pooling must use transaction mode.

## Alternatives considered

- Schema per tenant: many schemas, hard migrations.
- Database per tenant: too heavy for self-hosting.
- Application filters only: one bug leaks data.
