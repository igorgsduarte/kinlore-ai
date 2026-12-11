---
title: Release checklist for small teams
tags: [release, checklist]
---

# Release checklist for small teams

Reference: KINLORE-E2E-CLEAN-IMPORT.

## Before the release

- Merge all approved pull requests into the main branch.
- Run the full test suite and the migrations on a copy of the production data.
- Write the release notes. Name each user-visible change.

## After the release

- Monitor the error rate for one hour.
- Tag the release commit and close the milestone.
