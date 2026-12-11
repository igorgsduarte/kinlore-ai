# ADR-0010: MCP server in the AI service with Streamable HTTP

Status: Accepted (2026-12-10)

## Context

The MCP tools need retrieval, rendering and scanning, which live in `apps/ai`. Clients like Claude Code and Cursor support Streamable HTTP and OAuth 2.1.

## Decision

Host the MCP server in `apps/ai` at `/mcp` with the Streamable HTTP transport, in stateless mode. It is an OAuth resource server. In M-1 it accepts PATs. From M0 it validates access tokens from the authorization server in `apps/core`. Keep six tools. MCP writes create drafts only.

## Consequences

- No extra hop for search.
- `apps/ai` must validate tokens from `apps/core`.
- A small tool set is easier for LLM clients to use.

## Alternatives considered

- MCP in `apps/core` with calls to `apps/ai`: extra latency and duplicated contracts.
- stdio transport: does not work for a shared server.
