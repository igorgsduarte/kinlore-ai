# ADR-0002: Two services: NestJS core API and Python AI service

Status: Accepted (2026-12-10)

## Context

The AI ecosystem (LangGraph, sentence-transformers, the MCP Python SDK, Langfuse) is strongest in Python. CRUD, auth and the web app are simpler in TypeScript, and the maintainer wants to show NestJS. A Python monolith was rejected by the maintainer. Many small services would add operations cost for one maintainer.

## Decision

Build exactly two services. `apps/core` (NestJS) owns CRUD, auth, RBAC, versions, reviews, audit and serves the web build. `apps/ai` (Python) owns ingestion, retrieval, MCP, chat and workers. A third service needs a new ADR.

## Consequences

- Two languages and two toolchains in one repository.
- Clear ownership: each table has one writer service.
- The service boundary needs a contract (ADR-0006).

## Alternatives considered

- Python monolith (FastAPI): one language, but rejected by the maintainer.
- Microservices per domain: too much operations work for one maintainer.
- NestJS only, with AI in TypeScript: weaker AI libraries.
