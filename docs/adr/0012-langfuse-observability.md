# ADR-0012: Langfuse for traces, internal prompts and evaluations

Status: Accepted (2026-12-10)

## Context

The demo must show prompt management, online evaluation and observability. Kinlore itself manages user prompts, so the two must not overlap.

## Decision

Use Langfuse for traces of LLM calls, for internal Kinlore system prompts (chat, OpenUI, injection judge) and for scores (user feedback, online evaluations). User assets stay in Kinlore. The demo uses Langfuse Cloud. A self-hosted Langfuse is an optional compose profile.

## Consequences

- Clear separation: Langfuse holds Kinlore's prompts, Kinlore holds the team's prompts.
- Each internal prompt has a local fallback file, so Kinlore works without Langfuse.

## Alternatives considered

- OpenTelemetry only: no prompt management or scores.
- LangSmith: not open source.
