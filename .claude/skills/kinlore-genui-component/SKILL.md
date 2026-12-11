---
name: kinlore-genui-component
description: Add or change a generative UI component that the Kinlore chat renders with OpenUI — Zod schema, React implementation with shadcn/ui, allow-listed actions, regenerated system prompt in Langfuse, and tests. Use this skill whenever a task touches packages/genui, the OpenUI renderer, onAction handlers, or asks for a new card, table, form, widget or rich answer in the chat (for example "show assets as cards", "let the user fill the prompt variables in the chat", "render a comparison table").
---

# Kinlore generative UI component

The Kinlore chat lets the LLM build answers from UI components with OpenUI.
The LLM writes OpenUI Lang. The `<Renderer>` maps each statement to a component from `@kinlore/genui`.

## Why the rules are strict

The LLM output depends on retrieved content. Retrieved content can contain prompt injection.
So the model output is untrusted. The component library is the security boundary:

- The renderer can show only components that the library registers.
- A component can trigger only actions that the allow-list contains.
- A component never renders raw HTML and never opens an unchecked URL.

If a component breaks one of these conditions, an attacker who controls a document can control the user's screen.

## Procedure

1. **Check that a component is necessary.** Plain Markdown is often enough. Add a component only when it gives the user an action or a structure that text cannot give.

2. **Define the props schema** in `packages/genui/src/components/<name>/schema.ts` with Zod.
   - Use strict types. Limit string lengths. Use enums for fixed values.
   - Refer to assets by ID or slug only. The component loads trusted data from the API. Do not let the model pass the asset body.
   - Write a `.describe()` text for each prop. The system prompt uses these texts, so they decide how well the model uses the component.

3. **Implement the component** in `packages/genui/src/components/<name>/<name>.tsx`.
   - Build it from shadcn/ui primitives in `apps/web/src/components/ui/`.
   - Render Markdown only through the shared sanitizing Markdown renderer.
   - Pass every link through the shared `safeHref` function. Allow only `https:` and internal routes.
   - Put all visible text in i18n keys.
   - Meet WCAG 2.2 AA: keyboard access, focus state, labels, contrast.

4. **Declare actions.** If the component has buttons or forms:
   - Add each action to `packages/genui/src/actions.ts` with a Zod schema for its payload.
   - Handle it in the `onAction` handler in `apps/web/src/features/chat/`. The handler rejects any action that is not in the allow-list.
   - Actions that write data create drafts only. They never publish.

5. **Register the component** in the library (`createLibrary`) in `packages/genui/src/library.ts`.

6. **Regenerate the system prompt** and update it in Langfuse:
   ```
   pnpm --filter @kinlore/genui prompt:generate
   pnpm --filter @kinlore/genui prompt:push
   ```
   The push creates a new Langfuse prompt version with the label `staging`. Promote it to `production` only after a manual check in the chat. The local fallback file is `packages/genui/generated/system-prompt.md`. Commit it.

7. **Test.**
   - Unit test: the schema rejects invalid and oversized props.
   - Render test: the component renders a valid example. axe reports no violations.
   - Security test: a `javascript:` link, an `http:` link and an HTML string do not become active content.
   - Action test: `onAction` rejects an unknown action and an invalid payload.

8. **Update the graph:** `graphify update .`

## Fallback

Some models (for example small Ollama models) produce invalid OpenUI Lang.
The chat then falls back to plain Markdown. A new component must not break this fallback. Check that the answer is still useful as text.

## Checklist

- [ ] The schema is strict and every prop has a description.
- [ ] No raw HTML. All links use `safeHref`.
- [ ] Every action is in the allow-list with a payload schema. Write actions create drafts only.
- [ ] Visible text uses i18n keys.
- [ ] The system prompt is regenerated, pushed to Langfuse as `staging`, and the fallback file is committed.
- [ ] Unit, render, axe, security and action tests pass.
