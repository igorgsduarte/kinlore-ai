---
title: API error message
description: Write a Problem Details error body with a stable code and a helpful detail message for a new API error.
tags: [api, errors]
variables:
  - name: situation
    description: What went wrong, in the words of the engineer.
    required: true
  - name: status
    description: The HTTP status code, for example 422.
    required: true
  - name: endpoint
    description: The method and path, for example POST /v2/payouts.
    required: false
---

Design an error response for the Ledger HTTP API.

Endpoint: {{endpoint}}
HTTP status: {{status}}
Situation: {{situation}}

Return a JSON object in the RFC 9457 Problem Details format with these fields: `type` (a URL under https://docs.lanternfish.example/errors/), `title`, `status`, `detail`, `code` and `request_id`.

Rules:

- `code` is `snake_case`, short and stable. Clients will switch on it, so it must not contain values like amounts or IDs.
- `title` is a few words in title case and does not change between occurrences.
- `detail` explains this occurrence to a developer and tells them what to do next. Use amounts in the format "125000 EUR" (minor units).
- Do not include stack traces, SQL, host names or internal service names.
- If the situation is a validation problem, use status 400 and add an `errors` array with `field` and `code` per invalid field.
- If the request is valid but breaks a business rule, use status 422.

After the JSON, add one line that suggests where to document the error in the OpenAPI file.
