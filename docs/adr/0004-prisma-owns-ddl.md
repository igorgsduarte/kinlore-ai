# ADR-0004: Prisma owns all database DDL

Status: Accepted (2026-12-10)

## Context

Two services use one database. Two migration tools would conflict. Prisma does not support RLS, pgvector, HNSW or generated `tsvector` columns in its schema language.

## Decision

`packages/db` with Prisma is the only owner of DDL for schemas `core` and `rag`. Unsupported features are hand-written SQL inside each migration (`migrate dev --create-only`). `apps/ai` uses SQLAlchemy Core for DML only. A CI test compares its table definitions with the migrated database.

## Consequences

- One migration history.
- Developers must remember the hand-written SQL. The `kinlore-migration` skill and the isolation tests reduce this risk.
- The Python table definitions are duplicated and need the drift test.

## Alternatives considered

- Alembic for `rag` and Prisma for `core`: two histories, ordering problems.
- Raw SQL migrations only (for example dbmate): lose the Prisma Client types in `apps/core`.
