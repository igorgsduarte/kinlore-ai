# ADR-0016: OAuth 2.1 server in the core API, with PATs

Status: Accepted (2026-12-10)

## Context

MCP clients support OAuth 2.1 with discovery. Scripts and some clients need a simple token. The M-1 slice has no time for a full auth server.

## Decision

From M0, `apps/core` runs an OAuth 2.1 and OIDC server with `node-oidc-provider`. The MCP server validates its access tokens. Personal access tokens (PATs) stay available. In M-1, one admin account from env, a session cookie and PATs are enough.

## Consequences

- Standard MCP authorization from M0.
- One more security-critical component to maintain.

## Alternatives considered

- External IdP only (Keycloak, Auth0): extra container or vendor.
- PATs only: no standard MCP login flow.
