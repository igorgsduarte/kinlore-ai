# ADR-0019: The core API serves the web app, with Caddy at the edge

Status: Accepted (2026-12-11)

## Context

The web app is a static React build. Remote MCP clients need HTTPS. Self-hosters want few containers and no manual certificate work. A separate origin for the web app adds CORS and cross-site cookie problems.

## Decision

1. From M0, `apps/core` (NestJS) serves the web build with `@nestjs/serve-static`, with a fallback to `index.html` for client routes. It also sets the security headers and the CSP from `SECURITY.md` section 6.
2. Caddy is the only public entry point. It terminates TLS with automatic certificates and routes `/mcp` to `apps/ai` and all other paths to `apps/core`.
3. In M-1, `apps/web` runs with the Vite development server or as a static container, and calls `apps/ai` directly (ADR-0003).

## Consequences

- One origin: `HttpOnly`, `SameSite=Lax` cookies work without CORS.
- One container less than a separate web server.
- HTTPS for MCP clients without manual certificate steps.
- The core API image contains the web build. A web-only change rebuilds that image.

## Alternatives considered

- A separate Nginx container for the web app: one more container and a second origin.
- A CDN for the web app: not available to self-hosters by default.
- TLS in NestJS: manual certificate management.
