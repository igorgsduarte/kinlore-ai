---
name: write-release-notes
description: Write the internal and merchant-facing release notes for a release train from its list of merged pull requests and their labels. Use when the release captain asks for a changelog or release notes for a CalVer version such as 2026.12.1.
metadata:
  owner: ledger-team
---

# Write release notes

The release captain runs this skill after the code freeze, when the release branch exists. It produces two texts from the same list of pull requests.

## Input

- The version, for example `2026.12.1`.
- The list of pull requests merged since the previous release tag, each with its title, number, label and description. Get it with:

  ```bash
  git log --merges --format='%s' 2026.11.3..release/2026.12.1
  ```

Every pull request must have exactly one label: `feature`, `fix`, `chore` or `breaking`. If a pull request has no label, stop and list the unlabeled pull requests for the captain. Do not guess a label.

## Internal notes (for #ledger-releases)

Group by service (`ledger-api`, `quill-gateway`, `atlas-worker`), then by label. Use this order of labels: `breaking`, `feature`, `fix`, `chore`. One line per pull request: the title in plain words and the number, for example `Retry webhook deliveries on 429 (#2291)`. Mention migrations and new feature flags explicitly, with the flag key.

## Merchant notes (for the changelog page)

Merchants care about behavior, not about code. Include only `breaking`, `feature` and visible `fix` items.

- Write each item as a sentence about what the merchant can now do or what changed for them.
- Do not mention internal service names, ticket numbers, people or flags.
- For a feature behind a flag that is not at 100%, write "rolling out gradually" and do not promise a date.
- For a `breaking` item, add a "What you need to do" line and the deprecation date.

## Format

```text
# Release 2026.12.1 (2026-12-09)

## Breaking changes
...
## New
...
## Fixed
...
```

Leave out an empty section. Keep the merchant notes under 300 words.
