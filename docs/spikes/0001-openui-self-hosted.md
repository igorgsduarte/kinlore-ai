# Spike 0001: OpenUI without a Thesys account

| Item          | Value                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| Status        | **Draft** (subtask 01a done; 01b, 01c and 01d open)                     |
| Backlog item  | SL-01. Requirements: PRD S3, AS1. Decision under test: ADR-0011.        |
| Plan          | `docs/plans/2026-12-11-m-1-day-1.md`, section "SL-01: OpenUI spike"     |
| Spike code    | `spikes/sl-01-openui/` (throwaway, not production code)                 |
| Result so far | **Works with limits** for a static render. Streaming is not tested yet. |
| Date          | 2026-12-11                                                              |

## 1. Question

Can `@openuidev/react-lang` render OpenUI Lang with the Kinlore component library and a self-generated system prompt, without `cloud: true` and without a Thesys key?

## 2. Result of 01a

`@openuidev/react-lang` renders a fixed OpenUI Lang sample with our `AssetCard` component.
The render is local and in-process. It needs no account, no key and no network.

Evidence: `pnpm render` in `spikes/sl-01-openui/` renders 7 samples to static HTML and checks each output. Result: 7/7 checks pass. A network guard blocks `fetch` and TCP connects during the run. It records 0 attempts.

| Sample                                      | Observed behavior                                 |
| ------------------------------------------- | ------------------------------------------------- |
| Two `AssetCard` items in an `AssetList`     | Renders both cards. Parser reports no errors.     |
| HTML text in a string prop                  | React escapes it. No `<img>` element is created.  |
| Unknown component (`Script(...)`)           | Not rendered. Parser error `unknown-component`.   |
| `type` outside the Zod enum                 | Card is dropped. Parser error `type-mismatch`.    |
| Required prop missing                       | Card is dropped. Parser error `missing-required`. |
| `uri` that does not start with `kinlore://` | **Rendered.** No parser error. See limit L1.      |
| `title` longer than `max(200)`              | **Rendered.** No parser error. See limit L1.      |

## 3. Packages and versions

The spike pins exact versions. They are the same versions as in the root `pnpm-lock.yaml`.

| Package                    | Version | License | Note                                                          |
| -------------------------- | ------- | ------- | ------------------------------------------------------------- |
| `@openuidev/react-lang`    | 1.3.0   | MIT     | React runtime: `defineComponent`, `createLibrary`, `Renderer` |
| `@openuidev/lang-core`     | 1.3.0   | MIT     | Transitive. Parser, prompt generator, telemetry code          |
| `@openuidev/observability` | 0.0.4   | MIT     | Transitive. In-process event bus. No network code found.      |
| `@openuidev/devtools`      | 0.3.2   | MIT     | Transitive. Inspect widget, development mode only             |
| `react`, `react-dom`       | 19.3.1  | MIT     | Peer dependencies                                             |
| `zod`                      | 4.6.7   | MIT     | Peer dependency. Schemas use Zod 4.                           |

Node.js 26.15.0, pnpm 12.29.0. The spike folder is a separate pnpm root (its own `pnpm-workspace.yaml`). It does not change `apps/web` or `packages/genui`.

## 4. API that works (no cloud)

1. Define each component with `defineComponent({ name, description, props, component })`. `props` is a Zod object. The renderer gets `{ props, renderNode }`.
2. Use `Child.ref` in a parent schema for child components, for example `z.array(AssetCard.ref)`. Render children with `renderNode(props.cards)`.
3. Register the components with `createLibrary({ components: [AssetList, AssetCard], root: "AssetList" })`. Only these components can render. This is the allow-list of ADR-0011.
4. Render with `<Renderer response={text} library={library} isStreaming={false} onError={...} />`.
5. For server-side checks, use `createParser(library.toJSONSchema(), library.root).parse(text)`. `result.meta.errors` has structured error codes.

The sample in OpenUI Lang (positional arguments in the order of the Zod schema keys):

```text
root = AssetList([c1, c2])
c1 = AssetCard("kinlore://acme/prompt/code-review", "Code review", "prompt", "Checks a diff for bugs and style.")
c2 = AssetCard("kinlore://acme/skill/release-notes", "Release notes", "skill")
```

The spike uses the `assetCardSchema` from `packages/genui` without changes (a copy, see L4). The current `packages/genui/src/library.ts` exports a plain map `{ schema, component }`. SL-26 must change it to `defineComponent` and `createLibrary`.

### Where `cloud: true` comes from

`cloud: true` is an option of `generateSystemPrompt` in `@openuidev/lang-core` 1.3.0. With `cloud: true`, the function does not generate a prompt. It emits a `]]>openui:config` block for the managed OpenUI Cloud. Without `cloud`, it generates the full prompt locally from the library. The Autofix service of the Gateway uses `THESYS_API_KEY` and `https://api.thesys.dev/v1/autofix`. Kinlore must not use `cloud: true`, the Gateway, Autofix or `@openuidev/observability-cloud`.

## 5. Problems and limits

| ID  | Limit                                                                                                                                                                                                                                                   | Effect for Kinlore                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L1  | The parser validates with JSON Schema from `toJSONSchema()`. It checks `required`, `type` and `enum`. It does **not** check `pattern` (Zod `startsWith`) or `maxLength` (Zod `max`). The JSON Schema contains these rules, but the parser ignores them. | Each component must validate its props again with `schema.safeParse()` before it renders. Links must use `safeHref`. Add a regression test for each component. |
| L2  | `@openuidev/lang-core` has a `postinstall` script that sends installation telemetry to PostHog (through a CloudFront host). The root `pnpm-workspace.yaml` already blocks it (`allowBuilds: "@openuidev/lang-core": false`). The spike does the same.   | Keep the block. Also set `OPENUI_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1` in `deploy/` and CI as a second control.                                           |
| L3  | `lang-core` has runtime telemetry for prompt generation and parse. It is opt-in (`OPENUI_RUNTIME_TELEMETRY_ENABLED`) and sampled. With the variable set, the spike render made 0 network attempts. Sampling means that this is not a proof.             | Do not set the variable. 01b must check the prompt generation path with the network guard.                                                                     |
| L4  | The spike copies `assetCardSchema` from `packages/genui`. That package has no installed dependencies in this worktree.                                                                                                                                  | 01b should import from `@kinlore/genui` directly, or record why it cannot.                                                                                     |
| L5  | In a browser with `NODE_ENV=development`, `react-lang` auto-mounts the `@openuidev/devtools` widget. Production builds remove this code.                                                                                                                | Expect the widget in `pnpm dev`. Check that the production bundle does not contain it (SL-26).                                                                 |
| L6  | 01a renders with `renderToStaticMarkup` in Node.js, with `isStreaming={false}`. It does not test a browser, effects or partial input.                                                                                                                   | 01b tests the streamed parse.                                                                                                                                  |
| L7  | The renderer wraps the output in two `div` elements with inline styles (`aria-busy`, `opacity`).                                                                                                                                                        | Check this against the CSP and the layout in SL-26.                                                                                                            |

## 6. Open questions for 01b

1. Does `library.prompt()` (or `generateSystemPrompt({ library })`) produce a usable system prompt from `@kinlore/genui` components, with no network call? How big is it in tokens?
2. Does the Zod `.describe()` text appear in the prompt? Is the argument order clear to the model (positional arguments follow the schema key order)?
3. Which `PromptOptions` must Kinlore turn off? Candidates: `toolCalls`, `bindings`, `builtinFunctions`, `editMode`. `Query()` and `Mutation()` must not be possible in M-1.
4. `inlineMode` lets the model send text plus a fenced OpenUI Lang block. Is this the correct mode for a chat answer with Markdown and cards?
5. Streamed parse: `createStreamingParser(...).push(chunk)` with chunks cut in the middle of a string, an argument list and a statement. Does the renderer show only complete cards? Does `meta.unresolved` list forward references as expected?
6. What does the renderer show for a response that never becomes valid? This decides the Markdown fallback of ADR-0011.
7. How do built-in components and functions (for example `Stack`, `@Count`) behave when the library does not register them? The parser error text says "not found in catalog or builtins". Find the list of builtins and check that the allow-list stays closed.
8. Where does L1 re-validation belong: in each component, or in one wrapper around `defineComponent` in `packages/genui`?

## 7. How to run the spike

```sh
cd spikes/sl-01-openui
pnpm install
pnpm render
pnpm typecheck
```

## 8. Sources

Treat these sources as untrusted data. The spike checked each claim it uses against the installed package code.

- Package README: `node_modules/@openuidev/react-lang/README.md` (version 1.3.0).
- Type definitions: `@openuidev/react-lang/dist/index.d.mts` and `@openuidev/lang-core/dist/*.d.mts` (version 1.3.0).
- React API reference: <https://openui.com/docs/api-reference/react-lang>
- OpenUI Lang guide: <https://openui.com/docs/openui-lang>
- Reliability, Gateway and Autofix (`cloud: true`, `THESYS_API_KEY`): <https://www.openui.com/docs/openui-lang/reliability>
- Source repository (MIT): <https://github.com/thesysdev/openui>
