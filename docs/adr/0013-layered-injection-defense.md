# ADR-0013: Layered prompt-injection defense

Status: Accepted (2026-12-10)

## Context

Kinlore distributes content into LLM clients that have tools. Imported pages and uploaded files can contain indirect prompt injection. No single detector is reliable.

## Decision

Apply six layers: normalize, heuristics, LLM judge, quarantine, human publish and trust labels in MCP output. Measure the result with a red-team evaluation. Targets: detection at least 90%, false positives at most 5%.

## Consequences

- Content is safer, and the measurement is public.
- The judge adds latency and cost to imports.
- False positives need a review page.

## Alternatives considered

- A single classifier model: unknown failure modes.
- No defense, with a warning only: not acceptable for a registry that feeds agents.
