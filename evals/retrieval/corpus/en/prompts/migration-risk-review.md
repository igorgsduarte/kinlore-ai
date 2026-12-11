---
title: Migration risk review
description: Check a Postgres migration for locking, rewrite and compatibility risks before it reaches production.
tags: [database, postgres, migrations]
variables:
  - name: migration_sql
    description: The full SQL of the migration file.
    required: true
  - name: table_sizes
    description: Approximate row counts of the tables the migration touches.
    required: false
---

Review this Postgres 17 migration. It will run with `lock_timeout = '3s'` while the previous version of the application code is still serving traffic.

Approximate table sizes:

{{table_sizes}}

Migration:

```sql
{{migration_sql}}
```

For each statement, answer:

1. Which lock does it take, and for how long?
2. Does it rewrite the table or scan it under lock?
3. Can the previous version of the code still work after it runs (expand and contract)?
4. If it is risky, what is the safe alternative? For example `CREATE INDEX CONCURRENTLY` in a separate file without a transaction, or `ADD CONSTRAINT ... NOT VALID` followed by `VALIDATE CONSTRAINT`.

Then give a summary:

- Say if any touched table has more than 10 million rows. If yes, the migration needs a review from the database on-call.
- Say if the migration contains a backfill (`UPDATE` of many rows). If yes, recommend a batched job instead.
- End with one of: "Safe to ship", "Ship after changes" or "Do not ship".
