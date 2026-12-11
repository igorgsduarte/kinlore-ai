# ADR-0003: Build the AI slice first (M-1)

Status: Accepted (2026-12-10)

## Context

The maintainer has 3 days to put a working project on GitHub. The full target architecture (two services, OAuth 2.1, gRPC, outbox, RLS roles) does not fit in 3 days. The AI part is the most valuable part to show first.

## Decision

Milestone M-1 builds only `apps/ai`, `apps/web`, `packages/db`, `packages/genui`, the evaluations and the compose file. `apps/ai` has a temporary REST API for the web app, simple auth (one admin from env, session cookie, PAT for MCP) and one seeded workspace. The schema has `workspace_id` and RLS from the first migration. M0 moves the REST API to `apps/core` and revokes the extra grants of `ai_user`.

## Consequences

- A working demo in 3 days.
- Temporary code in `apps/ai/api/` and temporary grants on `core` tables. M0 must remove them.
- The target architecture stays documented, so the roadmap is credible.

## Alternatives considered

- Build the foundation first: nothing to show after 3 days.
- Build the full scope in 3 days: low quality.
