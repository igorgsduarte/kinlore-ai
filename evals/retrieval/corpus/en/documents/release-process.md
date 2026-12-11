---
title: Release process
description: The biweekly release train, CalVer version numbers, code freeze and hotfix branches.
tags: [release, versioning, process]
---

# Release process

The Ledger team ships `ledger-api`, `quill-gateway` and `atlas-worker` on a **release train**. The train leaves every second Wednesday. If your change is not on `main` when the train leaves, it takes the next train. Nobody holds the train for a feature.

## Calendar

| Day                   | Time (UTC) | What happens                                                            |
| --------------------- | ---------- | ----------------------------------------------------------------------- |
| Monday (release week) | 18:00      | Code freeze. The release branch `release/2026.12.1` is cut from `main`. |
| Tuesday               | all day    | Release candidate on staging. End-to-end suite and manual checks.       |
| Wednesday             | 09:00      | Go or no-go meeting (15 minutes).                                       |
| Wednesday             | 10:00      | Production deployment starts with the canary.                           |
| Thursday              | 12:00      | Release is marked stable if no rollback was needed.                     |

During the freeze, `main` stays open. Only the release branch is frozen.

## Version numbers

We use calendar versioning: `YYYY.MM.N`, where `N` is the release number within the month, starting at 1. Examples: `2026.12.1`, `2026.12.2`. Hotfixes add a patch number: `2026.12.1.1`.

All three services share the same version number for a train, even if one of them has no changes. This makes it easy to answer "what was running on the 4th?".

## Release captain

Each train has a release captain, chosen from the on-call primary of the release week. The captain:

1. Cuts the release branch with `make release-branch VERSION=2026.12.1`.
2. Writes the release notes from the merged pull requests. Each pull request must have one label: `feature`, `fix`, `chore` or `breaking`. Pull requests without a label block the release notes job.
3. Runs the go or no-go meeting.
4. Deploys with kestrel (see the deployment runbook).
5. Posts the release notes in `#ledger-releases` and on the merchant changelog page.

## Go or no-go

The release goes ahead only if all these are true:

- The end-to-end suite on staging passed on the release candidate.
- No open SEV1 or SEV2 incident.
- No `breaking` pull request without an approved RFC and a migration note for merchants.
- Product has signed off on any change behind a flag that will be turned on during the week.

If one condition is false, the captain decides with the engineering manager whether to drop the problematic commits (revert on the release branch) or skip the train.

## Cherry-picks

After the freeze, a change can join the release branch only as a cherry-pick of a commit already on `main`. A cherry-pick needs approval from the release captain and must fix a bug found in the release candidate. New features are never cherry-picked.

## Hotfixes

A hotfix is an urgent fix to the version running in production, outside the train.

1. Branch from the release tag: `git switch -c hotfix/2026.12.1.1 2026.12.1`.
2. Make the fix, with a regression test.
3. Get one approval. Deploy with the normal canary.
4. Merge the fix back to `main` the same day, so the next train includes it.

A hotfix is allowed only for a SEV1 or SEV2 incident, or for a security vulnerability with CVSS 7.0 or higher. Everything else waits for the train.
