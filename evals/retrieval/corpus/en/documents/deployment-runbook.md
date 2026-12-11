---
title: Deployment runbook
description: Step-by-step production deployment with the kestrel CLI, canary analysis and rollback.
tags: [deployment, runbook, kestrel, canary]
---

# Deployment runbook

This runbook describes how to deploy `ledger-api`, `quill-gateway` and `atlas-worker` to production. All three services are deployed with **kestrel**, the internal deployment CLI that wraps our Kubernetes clusters (`prod-eu-1` and `prod-us-2`).

Follow the steps in order. Do not skip the canary, even for a one-line change.

## 1. Prerequisites

Before you start, check every item:

- You are in the `deployers` group. Ask in `#ledger-eng` if you are not.
- Your kestrel CLI is version 4.2 or later: `kestrel version`.
- The release build passed CI on `main` and has a green "deployable" status.
- There is no active SEV1 or SEV2 incident. Check `#incidents`.
- It is not a deploy freeze window. Freezes:
  - Fridays after 15:00 UTC.
  - Weekends.
  - The last two business days of each month (month-end settlement).
  - Any date listed in the "Change freeze" calendar.

If you must deploy during a freeze, you need written approval from the engineering manager on call, posted in `#deploys`.

## 2. Announce the deployment

Post in `#deploys` with this format:

```text
:rocket: Deploying ledger-api 2026.12.1 to prod-eu-1, then prod-us-2
Changes: https://git.lanternfish.internal/ledger/ledger-api/compare/2026.11.3...2026.12.1
Owner: @your-handle
```

## 3. Start the canary

```bash
kestrel deploy ledger-api --version 2026.12.1 --cluster prod-eu-1 --strategy canary
```

The canary strategy sends **5% of traffic** to the new version. It runs for **20 minutes** by default. Do not shorten it with `--canary-duration` unless the incident commander asks you to.

During the canary, kestrel compares the new version with the baseline on these signals:

| Signal                   | Fail threshold                    |
| ------------------------ | --------------------------------- |
| HTTP 5xx rate            | More than 0.5% or 2x the baseline |
| p99 latency              | More than 1.3x the baseline       |
| Pod restarts             | Any restart caused by OOMKilled   |
| `ledger_postings_failed` | Any increase over baseline        |

If any signal fails, kestrel stops the canary and rolls back automatically. You get a message in `#deploys` with the reason.

## 4. Watch the canary

Open the dashboard that kestrel prints. It is named `Deploy / <service> / canary` in Grafana. Watch at least:

- The 5xx rate panel.
- The latency heatmap.
- The `atlas-worker` queue depth, if the change affects job producers.

You can check status from the CLI:

```bash
kestrel status ledger-api --cluster prod-eu-1
```

## 5. Promote

When the canary passes, kestrel asks for confirmation:

```bash
kestrel promote ledger-api --cluster prod-eu-1
```

Promotion rolls out in waves of 25%, with 3 minutes between waves. After `prod-eu-1` is at 100%, wait **10 minutes**, then repeat steps 3 to 5 for `prod-us-2`.

## 6. Roll back

Roll back as soon as you suspect the new version is causing harm. You do not need to be sure. Rolling back is cheap; a long incident is not.

```bash
kestrel rollback ledger-api --cluster prod-eu-1 --to 2026.11.3
```

- A rollback takes about 90 seconds for `ledger-api` and about 40 seconds for `quill-gateway`.
- `atlas-worker` drains in-flight jobs before it stops. A rollback can take up to 6 minutes. Use `--force-drain` only if jobs are stuck, because it requeues them.
- After a rollback, post in `#deploys` and open a ticket with the label `rollback`.

### Rollbacks and database migrations

kestrel never rolls back a database migration. Migrations must be backward compatible with the previous version of the code (see the database migration guide, "expand and contract"). If a migration itself is the problem, page the database on-call through Siren with the service `ledger-db`.

## 7. After the deployment

1. Post "done" in the thread in `#deploys`.
2. Check the error tracker for new issue groups for 30 minutes.
3. Close the release ticket.

## Troubleshooting

**`kestrel deploy` fails with `ImagePullBackOff`.** The image tag does not exist in the registry. Check that the CI "publish" job succeeded for this version.

**`kestrel deploy` fails with `quota exceeded`.** The namespace has hit its CPU quota during the surge. Run `kestrel deploy ... --max-surge 10%` to lower the surge.

**The canary is stuck at 0% traffic.** The new pods are not ready. Run `kestrel logs ledger-api --canary` and look for failed readiness probes. A common cause is a missing environment variable in the `ledger-api-config` secret.

**Two people try to deploy the same service.** kestrel holds a lock per service and cluster. The second person gets `lock held by @handle`. Talk to them. Never use `kestrel unlock` without asking the lock holder.
