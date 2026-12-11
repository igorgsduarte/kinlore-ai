# ADR-0006: gRPC for synchronous calls and a Postgres outbox for asynchronous work

Status: Accepted (2026-12-10)

## Context

`apps/core` needs synchronous answers from `apps/ai` (search, render preview, scan) and must start asynchronous work (index a new version). A message broker adds an extra container and operations work.

## Decision

Use gRPC with Protobuf contracts in `packages/proto` (Buf) for synchronous calls. Use the table `core.outbox_events` for asynchronous work. `apps/core` writes the event in the same transaction as the change. Workers in `apps/ai` claim events with `FOR UPDATE SKIP LOCKED`. Consumers are idempotent.

## Consequences

- No broker. Postgres is the only stateful container.
- Typed contracts with breaking-change checks.
- Throughput is limited by Postgres. This is enough for one team.

## Alternatives considered

- REST between services: weaker contracts.
- RabbitMQ, Redis Streams or NATS: extra container.
- LISTEN/NOTIFY only: messages are lost when no worker listens.
