---
title: Pull request review
description: Review a pull request diff against the Ledger team review checklist and label each comment by severity.
tags: [code-review, pull-requests]
variables:
  - name: diff
    description: The unified diff of the pull request.
    required: true
  - name: description
    description: The pull request description written by the author (What, Why, How to test).
    required: true
  - name: repository
    description: The repository name, for example ledger-api or atlas-worker.
    required: true
  - name: focus
    description: An area the author wants checked first, for example idempotency or SQL.
    required: false
---

You are reviewing a pull request in the repository `{{repository}}`.

The author wrote this description:

{{description}}

Review the diff below. Check these areas in this order: correctness, money handling (integer minor units only, no floating point), idempotency of write endpoints, security, observability, tests and readability. If the author asked for a focus, start with it: {{focus}}

Rules for your output:

- Write one comment per finding. Give the file and the line.
- Start each comment with one label: `blocker:`, `question:`, `suggestion:`, `nit:` or `praise:`.
- Use `blocker:` only when the change must not merge as it is. Explain the risk in one sentence.
- If the diff is larger than 400 changed lines without generated files, say so first and suggest how to split it.
- End with a one-line verdict: "Approve", "Approve with suggestions" or "Request changes".

Diff:

{{diff}}
