# ADR-0014: Assets as Markdown with YAML frontmatter

Status: Accepted (2026-12-10)

## Context

Assets must be portable, readable in Git and compatible with existing formats such as Agent Skills (`SKILL.md`).

## Decision

Store every asset as Markdown with YAML frontmatter. Skills follow the `SKILL.md` format. Prompt variables use logic-less `{{name}}` syntax. Versions are immutable integers.

## Consequences

- Import and export are simple.
- No template logic, so no template injection.
- Rich editing needs a Markdown round trip.

## Alternatives considered

- JSON documents: not readable for people.
- Jinja templates: logic and security risk.
