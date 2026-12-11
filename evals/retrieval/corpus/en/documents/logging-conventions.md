---
title: Logging conventions
description: Structured JSON log format, required fields, log levels, PII redaction and retention for Ledger services.
tags: [logging, observability]
---

# Logging conventions

Logs are how we understand a system after the fact. Bad logs make an incident longer. These conventions apply to all Ledger services, whatever the language.

## Format

All services log **one JSON object per line** to standard output. The log agent ships it to the log store. Do not write log files inside the container.

Example:

```json
{
  "ts": "2026-12-04T09:15:02.481Z",
  "level": "warn",
  "service": "ledger-api",
  "version": "2026.12.1",
  "env": "prod",
  "region": "eu-1",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
  "span_id": "00f067aa0ba902b7",
  "request_id": "req_7f3a9c2e1b",
  "merchant_id": "mer_01HZW8",
  "event": "payout.balance_check_failed",
  "msg": "Available balance below requested amount",
  "payout_id": "po_01HZX4",
  "shortfall_minor": 35000
}
```

## Required fields

| Field      | Type   | Description                                          |
| ---------- | ------ | ---------------------------------------------------- |
| `ts`       | string | RFC 3339 timestamp in UTC with milliseconds.         |
| `level`    | string | One of `debug`, `info`, `warn`, `error`.             |
| `service`  | string | Service name, for example `atlas-worker`.            |
| `version`  | string | Release version, for example `2026.12.1`.            |
| `env`      | string | `local`, `staging` or `prod`.                        |
| `trace_id` | string | OpenTelemetry trace ID. Empty only for startup logs. |
| `event`    | string | Stable, dot-separated event name in `snake_case`.    |
| `msg`      | string | Short human-readable message.                        |

Add `request_id` for anything that happens inside an HTTP request, and `job_id` for anything inside an `atlas-worker` job. Add `merchant_id` whenever you know it; it is the most common search filter during support cases.

### The `event` field

`event` is the field we build alerts and dashboards on. Choose it carefully and do not change it once it is in production. The format is `<domain>.<what_happened>`, in the past tense where possible: `payout.created`, `webhook.delivery_failed`, `ledger.posting_rejected`.

## Levels

- **error**: something failed and a person may need to act. An `error` log without action is a bug in the log. Every `error` must include `error.type` and `error.message`, and a stack trace in `error.stack` when available.
- **warn**: something unexpected happened, but the system handled it. Example: a retry succeeded.
- **info**: business events and state changes. Example: a payout changed status.
- **debug**: details for developers. Disabled in production by default. You can enable it for one merchant for one hour with `kestrel debug-logs ledger-api --merchant mer_01HZW8 --ttl 1h`.

Do not log at `info` inside tight loops. One log line per item in a batch of 10,000 items is a cost problem. Log a summary at the end of the batch instead.

## What never goes in a log

- Card numbers, CVV, full bank account numbers or IBANs.
- Passwords, API keys, tokens, session cookies, `Authorization` headers.
- Full request or response bodies of the merchant API.
- Email addresses and phone numbers in clear text.

The logging libraries (`lf-logging` for Kotlin and Python) redact known field names automatically: `iban`, `account_number`, `email`, `phone`, `authorization`, `password`, `secret`, `token`. An IBAN is masked to the country code and the last four characters: `DE**************1234`. If you add a new sensitive field, add its name to the redaction list in `lf-logging`; do not rely on reviewers to catch it.

## Retention

| Store          | Retention | Access                                 |
| -------------- | --------- | -------------------------------------- |
| Hot (search)   | 30 days   | All engineers                          |
| Cold (archive) | 1 year    | On request, with a ticket and a reason |
| Audit events   | 7 years   | Compliance team only                   |

Audit events are not logs. Write them through the `AuditTrail` API, which stores them in the `audit_events` table and in write-once storage.

## Sampling

`quill-gateway` samples access logs for successful `GET` requests at 10%. It always logs non-2xx responses and all write requests. Application logs are never sampled.
