---
title: HTTP API style guide
description: Conventions for public and internal REST APIs of ledger-api and quill-gateway, including errors, pagination and versioning.
tags: [api, rest, http, style-guide]
---

# HTTP API style guide

This guide applies to every HTTP API that the Ledger team exposes, whether to merchants (through `quill-gateway`) or to other internal teams. It aims for APIs that look like they were designed by one person.

If a rule here conflicts with an existing endpoint, do not change the endpoint. Follow the rule for new endpoints and record the exception in the API inventory.

## 1. Resources and URLs

- Use plural nouns in `kebab-case` for collections: `/v2/payouts`, `/v2/ledger-accounts`.
- Nest at most one level: `/v2/ledger-accounts/{account_id}/entries` is fine; `/v2/merchants/{id}/ledger-accounts/{id}/entries` is not.
- Identifiers are opaque strings with a type prefix: `acct_01HZX3...`, `po_01HZX4...`, `ent_01HZX5...`. Clients must not parse them.
- Use verbs only for actions that are not CRUD. Write them as a sub-resource with a `POST`: `POST /v2/payouts/{payout_id}/cancel`.

## 2. Methods and status codes

| Method   | Use                                     | Success code                   |
| -------- | --------------------------------------- | ------------------------------ |
| `GET`    | Read one resource or a list             | `200`                          |
| `POST`   | Create a resource or run an action      | `201` (create), `200` (action) |
| `PATCH`  | Partial update with JSON Merge Patch    | `200`                          |
| `DELETE` | Delete, or archive if history must stay | `204`                          |

We do not use `PUT`. Full replacement caused too many accidental data losses in API v1.

Use these error codes and no others without a review by the API guild:

- `400` the request is malformed or fails validation.
- `401` authentication is missing or invalid.
- `403` the caller is authenticated but not allowed.
- `404` the resource does not exist, or the caller cannot know that it exists.
- `409` conflict, for example an idempotency key reused with a different body.
- `422` the request is valid but breaks a business rule, for example a payout larger than the balance.
- `429` rate limited.
- `500` and `503` server errors.

## 3. Field naming and types

- JSON fields use `snake_case`. This differs from some other teams at Lanternfish; the reason is compatibility with API v1.
- Timestamps are strings in RFC 3339 with UTC offset `Z`: `"created_at": "2026-12-04T09:15:00Z"`. Name them with the suffix `_at`.
- Dates without time use `YYYY-MM-DD` and the suffix `_on`: `"settled_on": "2026-12-05"`.
- Money is an object with an integer amount in minor units and an ISO 4217 currency:

```json
{
  "amount": { "value_minor": 125000, "currency": "EUR" }
}
```

- Booleans start with `is_` or `has_`: `is_test_mode`, `has_pending_entries`.
- Enums are lowercase strings: `"status": "in_transit"`. Document every value. Clients must accept unknown values without failing.

## 4. Errors

Every error response uses the same body, based on RFC 9457 (Problem Details):

```json
{
  "type": "https://docs.lanternfish.example/errors/insufficient-balance",
  "title": "Insufficient balance",
  "status": 422,
  "detail": "The payout amount 125000 EUR is larger than the available balance 90000 EUR.",
  "code": "insufficient_balance",
  "request_id": "req_7f3a9c2e1b"
}
```

- `code` is stable and machine readable. Clients switch on `code`, never on `title` or `detail`.
- `detail` is for humans. It can change at any time.
- Validation errors add an `errors` array with one entry per field: `{"field": "amount.currency", "code": "unsupported_currency"}`.
- Never put stack traces, SQL or internal host names in an error body.

## 5. Pagination

All list endpoints use **cursor pagination**. Offset pagination is not allowed, because ledger tables are append-heavy and offsets skip or repeat rows.

Request parameters:

| Parameter    | Default | Maximum | Notes                                   |
| ------------ | ------- | ------- | --------------------------------------- |
| `page_size`  | 50      | 200     | Values above 200 return `400`.          |
| `page_token` | none    |         | Opaque. Copy it from the last response. |

Response:

```json
{
  "data": [ ... ],
  "next_page_token": "eyJpZCI6ImVudF8wMUhaWDUifQ",
  "has_more": true
}
```

A page token expires after **24 hours**. An expired token returns `400` with the code `page_token_expired`.

## 6. Idempotency

Every `POST` that creates a resource or moves money must accept the header `Idempotency-Key` (a client-generated UUID). The server stores the key with a hash of the request body for **72 hours**.

- Same key, same body: return the stored response, with the header `Idempotent-Replayed: true`.
- Same key, different body: return `409` with the code `idempotency_key_reused`.

## 7. Versioning

- The major version is in the path: `/v2/`. We are on v2. v1 is deprecated and will be removed on 2027-06-30.
- Adding a field, an endpoint or an enum value is not a breaking change.
- Removing or renaming a field, changing a type, or adding a required parameter is breaking. Breaking changes need a new major version and an RFC approved by the API guild.
- Deprecated fields are marked in the OpenAPI document with `deprecated: true` and return the header `Deprecation` with the date.

## 8. Headers and rate limits

- Every response includes `X-Request-Id`. If the client sends one, we echo it; otherwise we generate it. Log it with every log line (see the logging conventions).
- The default rate limit for merchant API keys is **600 requests per minute** per key, enforced by `quill-gateway`. Bulk endpoints such as `POST /v2/payouts/batch` count as 10 requests.
- Rate-limited responses return `429` with `Retry-After` in seconds and the headers `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`.

## 9. Documentation

Every endpoint is described in the OpenAPI 3.1 file `api/openapi.yaml` in the service repository. CI fails if a route exists in code but not in the file. Each operation has a summary, at least one example request and one example response, and every error code it can return.
