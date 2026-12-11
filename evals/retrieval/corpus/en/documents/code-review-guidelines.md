---
title: Code review guidelines
description: How the Ledger team at Lanternfish reviews pull requests, who approves what, and how fast.
tags: [engineering, code-review, pull-requests]
---

# Code review guidelines

These guidelines apply to every repository owned by the Ledger team: `ledger-api`, `quill-gateway`, `atlas-worker` and the shared `lf-common` libraries. They describe what an author does before asking for review, what a reviewer looks for, and how disagreements are settled.

## Why we review

Code review at Lanternfish has three goals, in this order:

1. Catch defects that tests do not catch, especially in money-moving code paths.
2. Spread knowledge, so that at least two people understand every change.
3. Keep the codebase consistent with our style guides.

Review is not a gate for seniority. A new hire's approval counts the same as a principal engineer's approval, with the exceptions listed under "Approval rules".

## Before you open a pull request

- Keep the diff under **400 changed lines**, not counting generated files and lockfiles. A larger change must be split into a stack of pull requests, or the author must explain in the description why it cannot be split.
- Write a description with three parts: **What**, **Why** and **How to test**. Link the ticket (for example `LED-1432`).
- Run `make check` locally. It runs the linters, the unit tests and the schema diff.
- Mark the pull request as a draft until CI is green. Reviewers are not notified about drafts.
- Add screenshots for any change in the merchant dashboard.

## Approval rules

| Repository      | Approvals needed | Extra rule                                                    |
| --------------- | ---------------- | ------------------------------------------------------------- |
| `ledger-api`    | 2                | One approver must be in the `ledger-owners` group.            |
| `quill-gateway` | 1                | Changes to rate-limit config need an SRE approval.            |
| `atlas-worker`  | 1                | Changes to retry policies need a second approval.             |
| `lf-common`     | 2                | Breaking changes need an announcement in `#ledger-eng` first. |

A pull request that touches a database migration always needs an approval from someone on the migration reviewers rota, whatever the repository. See the database migration guide.

## Response times

- First response from a reviewer within **one business day** (24 hours, excluding weekends).
- If nobody responds within one business day, the author pings the `@ledger-review` handle in `#ledger-eng`.
- Hotfixes during an incident are reviewed immediately by the incident commander or a delegate. They may merge with one approval, and a follow-up review happens within two business days.

## What reviewers look for

Reviewers work through this list roughly from top to bottom:

1. **Correctness.** Does the code do what the description says? Are edge cases handled: empty lists, zero amounts, negative amounts, currency with three decimal places (for example `KWD`)?
2. **Money handling.** Amounts are stored as integer minor units (`amount_minor`, a `Long`). Floating point is never used for money. Rounding uses banker's rounding only in the reporting module.
3. **Idempotency.** Every write endpoint in `ledger-api` accepts an `Idempotency-Key` header. New write endpoints must too.
4. **Security.** No secrets in code. Input is validated at the boundary. SQL uses bound parameters.
5. **Observability.** New code paths log with the fields from the logging conventions and emit a metric when they can fail.
6. **Tests.** New behavior has tests. Bug fixes have a regression test that fails without the fix.
7. **Readability.** Names are clear, functions are short, and comments explain why, not what.

## Comment labels

Prefix every review comment with a label so the author knows how much it matters:

| Label         | Meaning                                                      | Blocks merge?       |
| ------------- | ------------------------------------------------------------ | ------------------- |
| `blocker:`    | Must change before merge. Explain the risk.                  | Yes                 |
| `question:`   | The reviewer does not understand something. Needs an answer. | Yes, until answered |
| `suggestion:` | A better way exists, but the current code is acceptable.     | No                  |
| `nit:`        | Style or taste. The author may ignore it.                    | No                  |
| `praise:`     | Something done well. Use it; it matters.                     | No                  |

## Disagreements

If the author and a reviewer disagree after two rounds of comments, move the discussion to a 15-minute call. If the call does not settle it, the tech lead of the owning repository decides and records the decision as a comment on the pull request. Do not let a pull request sit for more than five business days because of a disagreement.

## Merging

- Use **squash merge** for all repositories except `lf-common`, which uses rebase merge to keep the history of individual commits.
- The author merges, not the reviewer, unless the author is out of office.
- Delete the branch after merge. The repository settings do this automatically.
