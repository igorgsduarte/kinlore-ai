# Security specification

Status: accepted. Writing standard: ASD-STE100, about 80%.

This document specifies the threat model and the controls.
`AGENTS.md` section 6 contains the short rules.

## 1. Assets to protect

| Asset                | Why it matters                                                                          |
| -------------------- | --------------------------------------------------------------------------------------- |
| Workspace content    | Private team knowledge. A leak across workspaces is the worst failure.                  |
| LLM clients of users | MCP output goes into the context of agents with tools. Injected text can make them act. |
| Provider API keys    | Cost and abuse.                                                                         |
| Tokens and sessions  | Access to all of the above.                                                             |
| The server           | SSRF and parser bugs can reach internal networks.                                       |

## 2. Threat model

| ID  | Threat                          | Entry point                                       | Main controls                                                               |
| --- | ------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------- |
| T1  | Cross-workspace data read       | API, MCP, SQL bug                                 | RLS with `FORCE`, isolation tests, workspace from token only                |
| T2  | Indirect prompt injection       | Imported URL, uploaded document, MCP `save_draft` | Normalize, scan, quarantine, trust labels, human publish                    |
| T3  | Injection through generative UI | Model output in chat                              | Component allow-list, Zod props, no raw HTML, `safeHref`, action allow-list |
| T4  | SSRF                            | `import_url_draft`, URL import in web             | Sandboxed fetcher                                                           |
| T5  | Malicious skill scripts         | Skill upload                                      | Store as text, never execute, label in UI                                   |
| T6  | Token theft or abuse            | PAT leak                                          | Hash at rest, prefix for scanners, scopes, expiry, rate limits, audit       |
| T7  | Key leak                        | Logs, API responses, traces                       | Encryption at rest, masking, log redaction                                  |
| T8  | XSS in the web app              | Asset content, Markdown                           | Sanitized Markdown, CSP                                                     |
| T9  | Parser exploit                  | PDF, DOCX, HTML                                   | Size limits, timeouts, maintained parsers, parsing in a worker process      |
| T10 | Denial of service               | Large uploads, many requests                      | Size limits, rate limits, job queue                                         |

## 3. Tenant isolation

1. The workspace comes from the session or the token. Never from a request parameter alone. A path parameter must match the token workspace.
2. Every transaction sets `app.workspace_id`. Without it, RLS returns no rows (fail closed).
3. Application roles do not have `BYPASSRLS` and do not own tables.
4. CI runs the isolation suite for every tenant table: a session for workspace A reads zero rows of workspace B and cannot insert rows for B.

## 4. Sandboxed fetcher

Module: `apps/ai/src/kinlore_ai/ingestion/fetch.py`. All outbound requests to user-supplied URLs go through it.

| Control                 | Value                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Schemes                 | `https` only. `http` only when `KINLORE_FETCH_ALLOW_HTTP=true` (development).                                                                                |
| Ports                   | 443 (and 80 with the setting above)                                                                                                                          |
| IP check                | Resolve DNS first. Reject private, loopback, link-local, CGNAT, multicast, reserved and cloud metadata addresses (IPv4 and IPv6). Connect to the checked IP. |
| Redirects               | Max 3. Check each target with the same rules.                                                                                                                |
| Size                    | Max 5 MB, streamed. Stop at the limit.                                                                                                                       |
| Time                    | Connect 5 s, total 15 s                                                                                                                                      |
| Content types           | `text/html`, `text/plain`, `text/markdown`. PDF and DOCX in MVP+.                                                                                            |
| Headers                 | Generic `User-Agent`. No cookies. No credentials.                                                                                                            |
| Allow-list or deny-list | Optional per workspace (MVP+)                                                                                                                                |

The fetcher pins the resolved IP for the connection. This blocks DNS rebinding.

## 5. Prompt-injection defense

Defense in depth. No single layer is enough.

```mermaid
flowchart LR
  in[content] --> n[1 normalize] --> h[2 heuristics] --> j{3 judge<br/>needed?}
  j -- no --> ok[clean]
  j -- yes --> llm[LLM judge] --> v{verdict}
  v -- clean --> ok
  v -- suspicious or malicious --> q[4 quarantine]
  ok --> pub[5 human publish] --> out[6 trust-labeled output]
```

| Layer            | Control                                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Normalize     | Remove zero-width characters, Unicode tag characters (U+E0000–U+E007F), bidi controls, HTML comments, hidden HTML (`display:none`, `hidden`, `aria-hidden`, white text).                                                                                                 |
| 2. Heuristics    | Pattern rules for instruction overrides ("ignore previous instructions"), role markers, tool-call syntax, data exfiltration links (Markdown images with query parameters), encoded payloads (long base64). Each rule has an ID and a weight.                             |
| 3. LLM judge     | A LangGraph graph `injection_judge`. It runs when the heuristic score passes a threshold, and on all URL imports. It uses a small model with structured output: `verdict`, `score`, `reason`. Its prompt comes from Langfuse. The judge sees the content as quoted data. |
| 4. Quarantine    | Flagged content becomes `trust_status = quarantined`. Retrieval excludes it. The content stays for review. A reviewer can release it, with an audit event.                                                                                                               |
| 5. Human publish | MCP writes create drafts only. Skills and agents need reviewer approval (MVP-demo).                                                                                                                                                                                      |
| 6. Trust labels  | MCP output wraps content in `<kinlore-content … trust="…">`. See `MCP_SPEC.md` section 6.                                                                                                                                                                                |

Evaluation: `evals/redteam/` contains payload families (direct override, hidden text, Unicode tags, exfiltration links, role play, encoded payloads, multilingual payloads) and a clean set. Targets: detection ≥ 90%, false positives ≤ 5%.

## 6. Generative UI

| Control              | Rule                                                                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Component allow-list | The renderer uses only the `@kinlore/genui` library. Unknown components render as plain text.                                                                         |
| Props                | Strict Zod schemas with length limits. Assets by ID or slug only.                                                                                                     |
| HTML                 | No `dangerouslySetInnerHTML`. Markdown goes through the sanitizing renderer.                                                                                          |
| Links                | `safeHref` allows `https:` and internal routes only.                                                                                                                  |
| Actions              | `onAction` accepts only allow-listed actions with valid payloads. Write actions create drafts only.                                                                   |
| CSP                  | `default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'`. `connect-src` adds the Langfuse host when browser tracing is on. |

## 7. Authentication and tokens

| Item       | M-1 slice                                                                                        | Target                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Web login  | One admin from `KINLORE_ADMIN_EMAIL` and `KINLORE_ADMIN_PASSWORD`. Argon2id hash on first start. | OAuth 2.1 / OIDC with `node-oidc-provider`. Local accounts and optional external IdP. |
| Session    | `HttpOnly`, `Secure`, `SameSite=Lax` cookie, signed with `KINLORE_SESSION_SECRET`                | Same                                                                                  |
| CSRF       | `SameSite=Lax` plus an `Origin` check on state-changing requests                                 | Same                                                                                  |
| MCP        | PAT                                                                                              | OAuth access token with audience `kinlore-mcp`, or PAT                                |
| PAT format | `kl_pat_` + 32 random bytes (base62). Show it one time. Store the SHA-256 hash.                  | Same, with scopes and expiry                                                          |

### 7.1 Authorization matrix

Principals:

- **M-1:** one `admin` session for the web app, and PATs for MCP. Both have full access to the one demo workspace, except the limits in the table.
- **Target:** workspace roles `owner`, `admin`, `editor`, `viewer`. `reviewer` is a permission that an `owner` or an `admin` gives to a member. A PAT or an OAuth token acts for its user, limited by its scopes `assets:read` and `drafts:write`.

Legend: ✅ allowed, ❌ denied, 🔒 own items only, R needs the `reviewer` permission.

| Action                                     | Owner | Admin | Editor | Viewer | Token `assets:read` | Token `drafts:write` | M-1 admin | M-1 PAT |
| ------------------------------------------ | ----- | ----- | ------ | ------ | ------------------- | -------------------- | --------- | ------- |
| Read published assets, search, MCP prompts | ✅    | ✅    | ✅     | ✅     | ✅                  | ✅                   | ✅        | ✅      |
| Use the chat                               | ✅    | ✅    | ✅     | ✅     | ❌                  | ❌                   | ✅        | ❌      |
| Create and edit drafts, import             | ✅    | ✅    | ✅     | ❌     | ❌                  | ✅                   | ✅        | ✅      |
| Publish a prompt or a document             | ✅    | ✅    | ✅     | ❌     | ❌                  | ❌                   | ✅        | ❌      |
| Publish a skill or an agent                | R     | R     | R      | ❌     | ❌                  | ❌                   | ✅        | ❌      |
| Approve or reject a review                 | R     | R     | R      | ❌     | ❌                  | ❌                   | n/a       | ❌      |
| Release content from quarantine            | R     | R     | ❌     | ❌     | ❌                  | ❌                   | ❌        | ❌      |
| Delete an asset                            | ✅    | ✅    | 🔒     | ❌     | ❌                  | ❌                   | ✅        | ❌      |
| Create and revoke own tokens               | ✅    | ✅    | ✅     | ✅     | ❌                  | ❌                   | ✅        | ❌      |
| Revoke tokens of other members             | ✅    | ✅    | ❌     | ❌     | ❌                  | ❌                   | n/a       | ❌      |
| Invite members, change roles               | ✅    | ✅    | ❌     | ❌     | ❌                  | ❌                   | n/a       | ❌      |
| Manage provider keys                       | ✅    | ✅    | ❌     | ❌     | ❌                  | ❌                   | env only  | ❌      |
| Read the audit log                         | ✅    | ✅    | ❌     | ❌     | ❌                  | ❌                   | n/a       | ❌      |
| Delete the workspace, transfer ownership   | ✅    | ❌    | ❌     | ❌     | ❌                  | ❌                   | n/a       | ❌      |

Rules:

1. A person cannot approve a review of their own change.
2. In M-1, quarantined content cannot be released. A person deletes it or imports a corrected source. The release flow comes in MVP-demo (X8).
3. A token never gets more rights than its user. When the role of a user changes, the rights of the token change at the next request.
4. Deny is the default. An action that is not in this table is denied.

## 8. Secrets

1. Read secrets from environment variables only. `deploy/.env.example` lists them without values.
2. Encrypt workspace provider keys with AES-256-GCM. The key is `KINLORE_ENCRYPTION_KEY`.
3. Never return a key in an API response. Return only the last 4 characters.
4. The logger redacts keys named `*key*`, `*token*`, `*secret*`, `*password*`, `authorization`.
5. Langfuse traces never contain tokens or keys.

## 9. Audit

Write an `audit_events` row for: login, logout, token create and revoke, asset publish, review decision, quarantine release, provider key change, member role change.

## 10. Supply chain and project security

- Dependabot for npm, pip (uv) and GitHub Actions.
- Pin GitHub Actions by commit SHA.
- CodeQL for TypeScript and Python.
- `SECURITY.md` at the repository root (MVP-demo) gives the disclosure process: private GitHub security advisory, response in 7 days.
