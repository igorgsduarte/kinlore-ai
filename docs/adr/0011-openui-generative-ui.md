# ADR-0011: Generative UI in the chat with OpenUI

Status: Accepted (2026-12-10)

## Context

A chat that answers only with text does not show the assets well. The maintainer considers generative UI crucial for the demo. Model output is untrusted because it depends on retrieved content.

## Decision

Use OpenUI (`@openuidev/react-lang`, MIT) with a Kinlore component library in `packages/genui`. Generate the system prompt from the library and manage it in Langfuse. Treat the library as the security boundary: Zod props, no raw HTML, `safeHref`, an action allow-list. Fall back to Markdown when the output is invalid.

## Consequences

- Rich, interactive answers.
- Risk: OpenUI may depend on a Thesys service. A 2-hour spike on day 1 checks this.
- Each new component needs schema, tests and a prompt update.

## Alternatives considered

- Plain Markdown: safe but weak demo.
- Vercel AI SDK generative UI with tool calls: more custom code, ties the chat to one SDK.
- Model-generated HTML: unsafe.
