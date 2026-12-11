---
name: plan-zero-downtime-migration
description: Plan a breaking Postgres schema change, such as a column rename or type change, as a sequence of expand and contract pull requests that never block traffic. Use when a user wants to rename, retype or drop a column or table in ledger-db or ops-db.
allowed-tools: [search, get_asset]
metadata:
  owner: ledger-team
  databases: "ledger-db, ops-db"
---

# Plan a zero-downtime migration

Use this skill when a schema change would break the code that is running now. The output is a plan of numbered pull requests. Each pull request is safe to deploy and to roll back on its own.

## 1. Classify the change

Ask the user for the current schema of the table, the target schema and the approximate row count. Then classify the change:

| Change                  | Phases needed                                                       |
| ----------------------- | ------------------------------------------------------------------- |
| Add a nullable column   | One pull request. No plan needed.                                   |
| Add a `NOT NULL` column | Expand, backfill, constrain                                         |
| Rename a column         | Expand, dual-write, backfill, switch reads, contract                |
| Change a column type    | Same as rename, with a new column of the new type                   |
| Drop a column           | Stop reads and writes, wait one release, contract                   |
| Split a table           | Expand, dual-write, backfill, switch reads, contract, per new table |

## 2. Write the plan

For each phase, write one pull request with:

- the migration SQL, if any,
- the code change,
- how to verify the phase in production before the next one starts,
- how to roll it back.

Rules for the SQL:

- Indexes: `CREATE INDEX CONCURRENTLY`, alone in a file with `-- shoal:no-transaction`.
- Constraints: `NOT VALID` first, `VALIDATE CONSTRAINT` in a later migration.
- No `UPDATE` of existing rows in a migration. Backfills are `atlas-worker` jobs; follow `backfill-checklist.txt`.

## 3. Add the timeline

The contract phase must wait at least one full release train (two weeks) after reads switched, so that a rollback never brings back code that needs the old column. State the earliest date for each phase.

## 4. Flag the reviews

- Tables over 10 million rows (`entries`, `postings`, `webhook_deliveries`, `audit_events` today): add "needs database on-call review" to every phase that touches them.
- No phase may run during month-end settlement, the last two business days of the month.
