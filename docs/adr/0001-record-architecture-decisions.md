# ADR-0001: Record architecture decisions

Status: Accepted (2026-12-10)

## Context

Kinlore is built by one maintainer with AI coding agents. Agents need the reasons behind decisions, or they reverse them. Readers of the repository also need the reasons to judge the design, so the reasons must be visible.

## Decision

Record each significant decision as an ADR in `docs/adr/NNNN-short-title.md`. Use the sections Status, Context, Decision, Consequences and Alternatives considered. Write in ASD-STE100 at about 80%. Do not change an accepted ADR. Write a new ADR that supersedes it.

## Consequences

- Agents and contributors can find the reason for each rule in `AGENTS.md`.
- Each architecture change costs one short document.

## Alternatives considered

- Decisions only in commit messages: hard to find.
- A wiki outside the repository: not versioned with the code.
