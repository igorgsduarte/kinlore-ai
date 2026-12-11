---
title: Database migration guide
description: How to write and ship safe Postgres schema migrations with shoal, using expand and contract.
tags: [database, postgres, migrations, shoal]
---

# Database migration guide

The Ledger platform stores its data in two Postgres 17 clusters: `ledger-db` (the double-entry ledger, about 2.1 billion rows in `entries`) and `ops-db` (jobs, webhooks, configuration). Schema changes to both go through **shoal**, our migration tool, and through the rules in this guide.

Most outages we had from migrations came from one of two causes: a lock that blocked traffic, or a deploy where old code met a new schema. The rules below prevent both.

## The golden rule: expand and contract

Code and schema are deployed separately. During a deployment, the old version and the new version of the code run at the same time, and a rollback can bring the old version back at any moment. So every migration must work with **both** the current code and the previous code.

Split every breaking change into phases:

1. **Expand.** Add the new column, table or index. Make it nullable or give it a default. Old code ignores it.
2. **Migrate code.** Deploy code that writes to both the old and the new structure, and reads from the old one.
3. **Backfill.** Copy existing data in batches (see below).
4. **Switch reads.** Deploy code that reads from the new structure.
5. **Contract.** After at least one full release cycle (two weeks), drop the old column or table in a separate migration.

Example: renaming `merchant_ref` to `external_reference` takes five pull requests over about three weeks. That is expected.

## Locks and timeouts

Every migration runs with these settings, which shoal sets for you:

```sql
SET lock_timeout = '3s';
SET statement_timeout = '15min';
```

If a migration cannot get its lock within 3 seconds, it fails instead of queueing behind a long query and blocking all traffic behind itself. Retry later; shoal retries 5 times with a 30-second pause.

### Statements that need care

| Statement                                 | Risk                                   | Safe alternative                                                           |
| ----------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------- |
| `CREATE INDEX`                            | Blocks writes for the whole build      | `CREATE INDEX CONCURRENTLY` in its own migration file                      |
| `ALTER TABLE ... ADD COLUMN ... NOT NULL` | Fails or rewrites on existing rows     | Add as nullable, backfill, then add a `CHECK ... NOT VALID` and `VALIDATE` |
| `ALTER COLUMN ... TYPE`                   | Full table rewrite with exclusive lock | Add a new column, dual-write, switch                                       |
| `ADD FOREIGN KEY`                         | Scans the table under lock             | `ADD CONSTRAINT ... NOT VALID`, then `VALIDATE CONSTRAINT`                 |
| `DROP COLUMN` used by running code        | Errors in old pods                     | Contract phase only, after code no longer reads it                         |
| `UPDATE` of many rows in one statement    | Long locks, replication lag, bloat     | Batched backfill job                                                       |

`CREATE INDEX CONCURRENTLY` cannot run inside a transaction. Put it in a file with the header `-- shoal:no-transaction`.

## Large tables

Any migration that touches a table with more than **10 million rows** needs a review from the database on-call, in addition to the normal code review. The tables above this limit today are `entries`, `postings`, `webhook_deliveries` and `audit_events`.

## Backfills

Do not backfill in a migration. Write a backfill job in `atlas-worker` instead:

- Process rows in batches of **5,000**, ordered by primary key.
- Sleep 200 ms between batches, or more if replication lag is above 5 seconds. The helper `throttle_on_replica_lag()` does this.
- Make the job resumable: store the last processed key in the `backfill_progress` table.
- Run it first in staging, and measure the duration. Announce production backfills longer than one hour in `#ledger-eng`.

## Writing a migration with shoal

```bash
shoal new add_settlement_batch_id --db ledger-db
```

This creates `migrations/ledger-db/20261204T101500_add_settlement_batch_id.sql`. Write forward SQL only. shoal has no down migrations; to undo a change, write a new forward migration.

Check it locally:

```bash
shoal lint migrations/ledger-db/20261204T101500_add_settlement_batch_id.sql
shoal apply --db ledger-db --env local
```

`shoal lint` flags the risky statements from the table above. You can silence a rule with `-- shoal:allow <rule>` and a reason on the same line, but the reviewer must agree.

## Shipping

1. Merge the migration pull request. CI applies it to staging automatically.
2. Production migrations run in the deployment pipeline, before the new code, with `kestrel migrate ledger-api --cluster prod-eu-1`.
3. Migrations never run during month-end settlement (the last two business days of the month).
4. If a migration fails in production, do not edit the file. Write a new migration that fixes the state, and get a new review.

## Checklist for reviewers

- Is the migration compatible with the code that is running now?
- Does any statement take an `ACCESS EXCLUSIVE` lock on a large table?
- Is every new index created concurrently, in its own file?
- Are new columns nullable or defaulted?
- Is there a backfill plan for existing rows?
- Does the pull request description say how long the migration took in staging?
