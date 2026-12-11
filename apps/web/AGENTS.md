# AGENTS.md: apps/web

React web app of Kinlore. The root `AGENTS.md` rules apply. This file adds local rules.

## Purpose

The web app lets people create, find and curate assets.
It has a chat that uses RAG over the workspace and renders generative UI with OpenUI.
In M-1 it calls `apps/ai` directly. From M0, `apps/core` serves the build and the web app calls `apps/core`.

## Stack

`docs/REPO_STRUCTURE.md` gives the tool versions.

| Area                  | Tool                                                                  |
| --------------------- | --------------------------------------------------------------------- |
| Build                 | Vite, TypeScript (strict)                                             |
| UI components         | shadcn/ui (Radix), Tailwind CSS                                       |
| Generative UI         | OpenUI `@openuidev/react-lang` with the library from `@kinlore/genui` |
| Server state          | TanStack Query with the client from `@kinlore/api-client`             |
| Routing               | TanStack Router                                                       |
| Markdown editor (M-1) | CodeMirror 6 with live preview. A WYSIWYG editor comes in MVP+.       |
| i18n                  | i18next. English in M-1. PT-BR and es-419 in MVP+.                    |
| Tests                 | Vitest, Testing Library, Playwright, axe                              |

## Folder map

| Folder                   | Content                                                          |
| ------------------------ | ---------------------------------------------------------------- |
| `src/features/library/`  | Asset list, search, filters, import                              |
| `src/features/editor/`   | Asset editor: frontmatter form and Markdown body                 |
| `src/features/chat/`     | Chat, streaming, citations, OpenUI renderer                      |
| `src/features/settings/` | Tokens (PAT), workspace settings                                 |
| `src/features/auth/`     | Login                                                            |
| `src/components/ui/`     | shadcn/ui components. Do not edit them by hand without a reason. |
| `src/lib/`               | Shared utilities                                                 |
| `src/i18n/`              | Translation files. English is the source.                        |

## Local rules

1. **Put each feature in its own folder** under `src/features/`. Do not import from the internals of another feature.
2. **Do not hard-code user-visible text.** Put all strings in `src/i18n/`.
3. **Render OpenUI output only with the `@kinlore/genui` library.** Handle only allow-listed actions in `onAction`.
4. **Never render raw HTML from asset content or model output.** Sanitize Markdown output. Sanitize links.
5. **Keep `{{variables}}` intact** in the editor. Show them as chips.
6. **Accessibility target: WCAG 2.2 AA.** Each page has an axe test.
7. **Use the generated API client.** Do not write `fetch` calls by hand for the Kinlore API.

## Commands (planned)

| Task            | Command                            |
| --------------- | ---------------------------------- |
| Develop         | `pnpm --filter @kinlore/web dev`   |
| Build           | `pnpm --filter @kinlore/web build` |
| Test            | `pnpm --filter @kinlore/web test`  |
| End-to-end test | `pnpm --filter @kinlore/web e2e`   |
| Lint            | `pnpm --filter @kinlore/web lint`  |
