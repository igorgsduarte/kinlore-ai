---
title: Ledger platform architecture overview
description: The services, data stores and request flows of the Lanternfish Ledger platform.
tags: [architecture, services, overview]
---

# Ledger platform architecture overview

This document gives a map of the Ledger platform for new engineers and for teams that integrate with us. It describes what each component does, how a payout flows through the system, and the main design decisions. Detailed designs are in the RFC folder of each repository.

## Context

Lanternfish lets online merchants receive card payments and pay out the balance to their bank accounts. The Ledger platform is the system of record for every amount of money a merchant owns. It answers two questions at any time: "how much money does this merchant have?" and "why?".

The platform runs in two regions, `eu-1` (Frankfurt) and `us-2` (Oregon). Each merchant is pinned to one home region, chosen at sign-up from their country. Merchant data does not leave its home region, except for aggregated reporting.

## Components

| Component       | Language    | Responsibility                                                            | Owner         |
| --------------- | ----------- | ------------------------------------------------------------------------- | ------------- |
| `quill-gateway` | Go          | Edge API gateway: TLS, API key auth, rate limits, routing by region       | Ledger team   |
| `ledger-api`    | Kotlin      | Double-entry ledger, balances, payouts API, statements                    | Ledger team   |
| `atlas-worker`  | Python      | Asynchronous jobs: payout submission, webhooks, reconciliation, backfills | Ledger team   |
| `ledger-db`     | Postgres 17 | Ledger accounts, entries, postings, balances                              | Ledger team   |
| `ops-db`        | Postgres 17 | Job queue, webhook deliveries, configuration                              | Ledger team   |
| Tidepool        | (event bus) | Company-wide event streaming between teams                                | Platform team |
| Beacon          | Go          | Feature flags                                                             | Platform team |
| Keystone        | (managed)   | Secrets manager                                                           | Security team |
| Bank connector  | Java        | Talks to partner banks over SEPA, ACH and local rails                     | Treasury team |

### quill-gateway

All merchant traffic enters through `quill-gateway`. It terminates TLS, validates the API key, applies the rate limit (600 requests per minute per key by default) and forwards the request to `ledger-api` in the merchant's home region. It adds the headers `X-Request-Id` and `X-Merchant-Id`. Downstream services trust `X-Merchant-Id` only when the call comes from the gateway over mTLS.

### ledger-api

`ledger-api` is the heart of the platform. It implements a **double-entry ledger**: every movement of money is a _posting_ made of two or more _entries_, and the entries of a posting always sum to zero. Balances are never updated in place. A merchant's balance is the sum of the entries on their accounts, cached in the `balances` table and updated in the same transaction as the posting.

Each merchant has several ledger accounts: `available`, `pending`, `reserve` and `fees`. A card payment first credits `pending`; when the funds settle (usually after two days) a posting moves them from `pending` to `available`.

### atlas-worker

`atlas-worker` runs all work that does not need to finish inside an HTTP request. Jobs are stored in the `jobs` table in `ops-db` and claimed with `SELECT ... FOR UPDATE SKIP LOCKED`. We chose a Postgres queue over a separate broker because it lets a job be enqueued in the same transaction as the business change that caused it. This is the transactional outbox pattern.

Main job types:

- `payout.submit`: sends a payout to the bank connector.
- `webhook.deliver`: sends an event to a merchant endpoint. Retries with exponential backoff for up to **3 days** (16 attempts).
- `reconcile.daily`: compares our postings with the bank statements at 04:00 UTC.
- `backfill.*`: one-off data migrations.

### Tidepool

`ledger-api` publishes domain events (`payout.created`, `payout.paid`, `balance.changed`) to Tidepool through the outbox. Other teams consume them; for example the risk team reacts to `balance.changed`. The Ledger team does not consume events from other teams in the money path, to keep the ledger independent.

## Flow of a payout

1. The merchant calls `POST /v2/payouts` with an `Idempotency-Key`.
2. `quill-gateway` authenticates the key and forwards the request to `ledger-api` in the home region.
3. `ledger-api` checks the available balance and, in one database transaction:
   - creates the payout with status `pending`,
   - creates a posting that moves the amount from `available` to `payout_in_transit`,
   - enqueues a `payout.submit` job and an outbox event.
4. The API returns `201` with the payout.
5. `atlas-worker` picks up the job and calls the bank connector.
6. The bank connector reports the result. On success, `atlas-worker` calls `ledger-api` to mark the payout `paid` and close the transit posting. On failure, a reversal posting returns the money to `available` and the status becomes `failed`.
7. A `webhook.deliver` job notifies the merchant of each status change.

## Key design decisions

- **Integer minor units for money.** No floats anywhere. See the API style guide for the JSON format.
- **Append-only ledger.** Entries are never updated or deleted. Corrections are new postings. This gives a full audit trail and makes reconciliation possible.
- **Postgres for the queue.** One less system to operate, and transactional enqueue. The cost is that `ops-db` needs vacuum tuning; see the runbook "ops-db bloat".
- **Region pinning.** Simplifies data residency rules and keeps cross-region latency out of the money path. The cost is that a regional outage affects all merchants of that region; failover is manual and needs IC approval.

## Service level objectives

| Service         | SLO                                              |
| --------------- | ------------------------------------------------ |
| `quill-gateway` | 99.95% of requests succeed, monthly              |
| `ledger-api`    | 99.9% of requests under 300 ms at p99, monthly   |
| Payouts         | 99% submitted to the bank within 5 minutes       |
| Webhooks        | 99% of first delivery attempts within 30 seconds |

The error budget of each SLO is reviewed in the weekly reliability review. When a service has used its monthly budget, feature releases for it stop until the budget recovers.
