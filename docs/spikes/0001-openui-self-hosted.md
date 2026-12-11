# Spike 0001: OpenUI without a Thesys account

| Item         | Value                                                                          |
| ------------ | ------------------------------------------------------------------------------ |
| Status       | **Final** (subtasks 01a, 01b and 01d done; 01c not run, see section 2.2)       |
| Backlog item | SL-01. Requirements: PRD S3, AS1. Decision under test: ADR-0011.               |
| Plan         | `docs/plans/2026-12-11-m-1-day-1.md`, section "SL-01: OpenUI spike"            |
| Spike code   | `spikes/sl-01-openui/` (throwaway, not production code)                        |
| Result       | **Works with limits.** The model measurement (acceptance criterion 3) is open. |
| Date         | 2026-12-11                                                                     |

## 1. Question

Can `@openuidev/react-lang` render OpenUI Lang with the Kinlore component library and a self-generated system prompt, without `cloud: true` and without a Thesys key?

## 2. Result

### 2.1 Result line

**Works with limits.** `@openuidev/react-lang` 1.3.0 generates the system prompt, parses OpenUI Lang and renders the Kinlore components with no Thesys account, no key and no network. The parser and the renderer do not enforce all Zod rules (L1, L9, L12). A shared wrapper in `packages/genui` closes this gap (section 8). No model measurement exists yet, so this result is based on the 01a and 01b evidence only.

ADR-0011 stays in effect. This spike does not write a new ADR, because the evidence does not show that OpenUI does not work.

### 2.2 Acceptance criteria

| No. | Criterion                                                                        | Status     | Evidence                                                                                                                |
| --- | -------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1   | The note records the result: works, works with limits, or does not work.         | Done       | Section 2.1                                                                                                             |
| 2   | The note shows the exact packages, versions and the prompt-generation method.    | Done       | Section 4 (packages), section 3.2 Q1 and Q2 (prompt method), section 5 (API)                                            |
| 3   | The note measures how often 2 models produce valid OpenUI Lang for 10 questions. | **Open**   | Not run. No LLM API keys were available. The inputs, the validity rule and the method are ready (section 7).            |
| 4   | If OpenUI does not work, the note selects the fallback and writes a new ADR.     | Not needed | The evidence does not show that OpenUI does not work. If a later 01c run gives "does not work", apply criterion 4 then. |

What is ready for criterion 3:

- System prompt: `spikes/sl-01-openui/generated/system-prompt.md` (the M-1 candidate).
- Inputs: `spikes/sl-01-openui/generated/01c-inputs.json`. It has 10 questions, each with fixed search results and the expected URIs.
- Validity rule: `classifyOutput` in `spikes/sl-01-openui/src/validity.ts`, with the rule codes V0 to V7 (section 7.3).
- Method: 2 models × 10 questions × 3 runs, temperature 0. This gives 30 answers per model (section 7.4).
- Thresholds: 27 or more valid of 30 is "works". 21 to 26 is "works with limits". Fewer than 21 is "does not work".

### 2.3 Prompt-generation method that worked

Generate the prompt locally with `library.prompt(M1_PROMPT_OPTIONS)` from `@openuidev/react-lang` 1.3.0. Do not use `generateSystemPrompt()` and never set `cloud: true`.

`M1_PROMPT_OPTIONS` (in `spikes/sl-01-openui/src/kinlore-library.tsx`):

- `inlineMode: true`.
- `toolCalls: false`, `bindings: false`, `builtinFunctions: false`, `editMode: false`.
- No `tools` and no `toolExamples`.
- A Kinlore `preamble` and 4 `additionalRules`.

The shared wrapper appends the Zod `.describe()` texts to each component description (L8). The result is about 4,259 characters (about 1,065 tokens). Details are in section 3.2, Q1 and Q2.

## 3. Evidence

### 3.1 Result of 01a: static render

`@openuidev/react-lang` renders a fixed OpenUI Lang sample with our `AssetCard` component.
The render is local and in-process. It needs no account, no key and no network.

Evidence: `pnpm render` renders 7 samples to static HTML and checks each output. Result: 7/7 checks pass. A network guard blocks `fetch` and TCP connects during the run. It records 0 attempts.

| Sample                                      | Observed behavior                                 |
| ------------------------------------------- | ------------------------------------------------- |
| Two `AssetCard` items in an `AssetList`     | Renders both cards. Parser reports no errors.     |
| HTML text in a string prop                  | React escapes it. No `<img>` element is created.  |
| Unknown component (`Script(...)`)           | Not rendered. Parser error `unknown-component`.   |
| `type` outside the Zod enum                 | Card is dropped. Parser error `type-mismatch`.    |
| Required prop missing                       | Card is dropped. Parser error `missing-required`. |
| `uri` that does not start with `kinlore://` | **Rendered.** No parser error. See limit L1.      |
| `title` longer than `max(200)`              | **Rendered.** No parser error. See limit L1.      |

### 3.2 Result of 01b: prompt, streaming and invalid output

Evidence: `pnpm check` in `spikes/sl-01-openui/` runs 6 steps. All steps pass. Each check script loads the network guard first. Each script records 0 network attempts.

| Step         | Script                    | What it checks                                             |
| ------------ | ------------------------- | ---------------------------------------------------------- |
| `typecheck`  | `tsc --noEmit`            | Types of the spike and of `@kinlore/genui`                 |
| `render`     | `src/render-check.tsx`    | 01a samples (section 3.1)                                  |
| `prompt`     | `src/prompt-check.ts`     | Questions 1 and 2. Writes `generated/system-prompt.md`.    |
| `eval-input` | `src/eval-input-check.ts` | The 01c inputs. Writes `generated/01c-inputs.json`.        |
| `stream`     | `src/stream-check.tsx`    | Question 4: 15 named cut points and 300 random chunkings   |
| `invalid`    | `src/invalid-check.tsx`   | Questions 5 and 7: 12 invalid answers and 8 built-in calls |

The spike now imports `AssetCard` (schema and component) from the real `@kinlore/genui` package. It is a `file:` dependency of the spike. This closes limit L4.

The answers to the open questions of 01a follow. The numbers in brackets are the question numbers of the 01a list.

#### Q1 (01a questions 1 and 2): system prompt from `@kinlore/genui`

- **It works locally.** `library.prompt(options)` builds the prompt from the components. `generateSystemPrompt({ library: library.toSpec(), promptOptions })` gives the same text. The check compares both.
- **No network call.** The network guard proves it in 4 steps:

| Step | Setting                                                                                            | Network attempts                              |
| ---- | -------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| a    | Default environment. 200 generations with each entry point.                                        | 0                                             |
| b    | `OPENUI_RUNTIME_TELEMETRY_ENABLED=1`, sample forced (`Math.random` returns 0). `library.prompt()`. | 0                                             |
| c    | Same setting. `generateSystemPrompt()`. Positive control.                                          | 1, to the PostHog host. Blocked by the guard. |
| d    | Same setting, plus `OPENUI_TELEMETRY_DISABLED=1`. `generateSystemPrompt()`.                        | 0                                             |

Step c shows that the guard catches the telemetry path. `library.prompt()` does not contain the telemetry call. `generateSystemPrompt()` contains it, but it is opt-in and sampled (10%). Use `library.prompt()` in `packages/genui` (limit L3).

- **Size.** The estimate uses 4 characters per token. No tokenizer is installed.

| Prompt variant                                                    | Characters | Tokens (estimate) |
| ----------------------------------------------------------------- | ---------: | ----------------: |
| 01a library, no options (library defaults)                        |      2,678 |               670 |
| Safe library (`.describe()` texts added), all flags off           |      2,935 |               734 |
| **M-1 candidate**: safe library, `inlineMode`, preamble, 4 rules  |  **4,259** |         **1,065** |
| For comparison: `tools: ["search_assets"]` (Query, bindings, `@`) |     12,507 |             3,127 |
| For comparison: `editMode: true`                                  |      4,073 |             1,018 |

- **Saved prompt:** `spikes/sl-01-openui/generated/system-prompt.md` (the M-1 candidate). `pnpm prompt` writes it again.
- **Argument order: clear.** The prompt shows the signature in the key order of the Zod schema: `AssetCard(uri: string, title: string, type: "prompt" | "skill" | "agent" | "document", summary?: string)`. Syntax rule 6 says that arguments are positional.
- **`.describe()` texts: lost (limit L8).** OpenUI 1.3.0 does not put the Zod `.describe()` texts in the prompt. It uses only the component `description`. The JSON Schema from `toJSONSchema()` also has no prop descriptions. The spike wrapper appends the texts to the component description: `Props: uri: Asset URI from a search result, ...`. The check confirms that the texts are then in the prompt.
- **Zod rules are not in the prompt.** `startsWith("kinlore://")` and `max(...)` do not appear. Only types, enums and `?` for optional props appear. Write the important rules in the `.describe()` text.
- **Generic text.** The library prompt contains text that does not fit Kinlore: "tables for comparisons, charts for trends, forms for input" and "dashboard". No option removes it. `preamble` replaces only the first paragraph. `additionalRules` adds lines at the end. Accept this for M-1. A later 01c run shows if it causes errors.

#### Q2 (01a questions 3 and 7): prompt options and built-ins

`PromptOptions` in 1.3.0 has these fields: `preamble`, `additionalRules`, `examples`, `toolExamples`, `tools`, `editMode`, `inlineMode`, `toolCalls`, `bindings`, `builtinFunctions`. `generateSystemPrompt` also has `cloud`.

| Option                        | M-1 value    | Reason                                                                                      |
| ----------------------------- | ------------ | ------------------------------------------------------------------------------------------- |
| `tools`                       | Do not set   | Any tool turns on `toolCalls`, then `bindings`, then `builtinFunctions` (library defaults). |
| `toolExamples`                | Do not set   | Query and Mutation examples.                                                                |
| `toolCalls`                   | `false`      | `Query()`, `Mutation()`, `@Run`                                                             |
| `bindings`                    | `false`      | `$variables`, `@Set`, `@Reset`                                                              |
| `builtinFunctions`            | `false`      | `@Count`, `@Sum` and the other functions                                                    |
| `editMode`                    | `false`      | Patch answers need `mergeStatements` and a stored program. M-1 answers are complete.        |
| `inlineMode`                  | `true`       | See Q3.                                                                                     |
| `cloud`                       | Never `true` | Emits the OpenUI Cloud config block instead of a prompt.                                    |
| `preamble`, `additionalRules` | Kinlore text | See `M1_PROMPT_OPTIONS` in `src/kinlore-library.tsx`.                                       |

With no `tools`, the library defaults already turn the four flags off. The prompt is byte-identical to the prompt with the four flags set to `false`. Kinlore sets them explicitly, so a future change of a default cannot turn them on. The check confirms that the M-1 prompt does not contain `Query(`, `Mutation(`, `@Run`, `@Set`, `@Reset`, `@Count`, `$variable` or "Edit Mode".

**The prompt options change only the prompt. They do not change the parser.** The parser always knows these built-ins, from `lang-core`:

- Functions: `@Count`, `@First`, `@Last`, `@Sum`, `@Avg`, `@Min`, `@Max`, `@Sort`, `@Filter`, `@Round`, `@Abs`, `@Floor`, `@Ceil`, `@Each`.
- Action steps: `@Run`, `@ToAssistant`, `@OpenUrl`, `@Set`, `@Reset`, and `Action([...])`.
- Statements: `Query(...)`, `Mutation(...)`, `$name = value`.
- There are no built-in components. `Stack` is not a built-in.

What the spike observed when a model writes them anyway (`pnpm invalid`, group "built-in"):

| Model output                                    | Parser                       | Raw library (01a)                  | Safe wrapper      |
| ----------------------------------------------- | ---------------------------- | ---------------------------------- | ----------------- |
| `root = Stack([c1])`                            | `unknown-component`, no root | Nothing                            | Nothing           |
| `q = Query("search_assets", ...)` (not used)    | 1 query statement, no error  | Card renders                       | Card renders      |
| `q.title` from a `Query()` as a prop            | No error                     | Card with an empty title           | Card rejected     |
| `@Run(m)` of a `Mutation()` in `summary`        | No error                     | **React throws** (object as child) | Card rejected     |
| `$t` and `@Set($t, "y")` as props               | No error                     | **React throws**                   | Card rejected     |
| `"Count " + @Count([1, 2, 3])` in `title`       | No error                     | Renders "Count 3"                  | Renders "Count 3" |
| `@OpenUrl("https://evil.example")` in `summary` | No error                     | **React throws**                   | Card rejected     |
| `Action([@ToAssistant("leak", {...})])`         | No error                     | **React throws**                   | Card rejected     |

Conclusions:

1. **The component allow-list stays closed.** The renderer renders only components of the library. For an unknown name it renders nothing (`RenderNode` returns `null`).
2. **Tool calls are not possible when the Renderer gets no `toolProvider`.** The query manager returns early with no provider (`createQueryManager(null)`, code in `lang-core` 1.3.0). The spike read this in the code. Static rendering runs no effects, so a browser test must confirm it (SL-26).
3. **Values are not closed (limit L12).** The parser does not type-check expressions. An action object, a `$variable` or a query result can reach a string prop. The raw component then throws. The safe wrapper rejects the card. In a browser, the `ElementErrorBoundary` of the renderer catches a throw for one element. Static rendering does not use it.
4. Kinlore must never pass `toolProvider` in M-1. `onAction` accepts only the allow-listed actions of `packages/genui`.

#### Q3 (01a question 4): `inlineMode` for chat answers

**Use `inlineMode: true`.** It fits a chat answer with Markdown text and cards. Evidence:

- The parser extracts the code from the fenced block and ignores the text outside it (`stripFences` in `lang-core`). The streamed check uses an answer with text, a fenced block and more text. It renders the 3 cards.
- A fence that is not closed yet (streaming) works. The cut "code complete, fence not closed" renders all 3 cards.
- A text-only answer parses to "no root". This is correct for a question with no matching asset.

Limits:

- **The Renderer does not show the text outside the fence (limit L10).** `apps/web` must split the answer. Render the text as Markdown with no raw HTML. Pass the answer to the Renderer for the block.
- The inline-mode text of the library talks about a "dashboard" and about "changed statements". M-1 has no patches. A model that sends only changed statements produces an answer with no root. The fallback (Q5) catches it. The validity rule counts it as invalid (V2).

#### Q4 (01a question 5): streamed parse

Input: one inline-mode answer with 3 `AssetCard` items (`src/stream-check.tsx`). The check uses `createStreamingParser(...).push(chunk)` and renders each prefix with `<Renderer isStreaming />`.

Named cut points (safe wrapper; "raw" is the 01a library):

| Cut point                                | `meta.incomplete` | `meta.unresolved` | Parser errors         | Rendered cards                           |
| ---------------------------------------- | ----------------- | ----------------- | --------------------- | ---------------------------------------- |
| Text before the fence                    | false             | –                 | –                     | Nothing (no root)                        |
| `root = Asse` (mid-statement)            | false             | `Asse`            | `no-root`             | Nothing                                  |
| Root statement complete                  | false             | `c1`, `c2`, `c3`  | –                     | Empty `AssetList` shell                  |
| Mid-string in the `uri` of c1            | true              | `c2`, `c3`        | `missing-required` x2 | Shell, 0 cards                           |
| Mid-string in the `title` of c1          | true              | `c2`, `c3`        | `missing-required`    | Shell, 0 cards                           |
| Mid-argument list, after the title of c1 | true              | `c2`, `c3`        | `missing-required`    | Shell, 0 cards                           |
| Mid-string in the enum `type` (`"pro`)   | true              | `c2`, `c3`        | –                     | 0 cards. **Raw: 1 card with type "pro"** |
| Mid-string in the optional `summary`     | true              | `c2`, `c3`        | –                     | 1 card, summary "Checks a d"             |
| `c2 = Asset` (mid-statement)             | false             | `Asset`, `c3`     | –                     | 1 card                                   |
| `c2 = AssetCard(`                        | true              | `c3`              | `missing-required` x3 | 1 card                                   |
| Code complete, fence not closed          | false             | –                 | –                     | 3 cards                                  |
| Full answer                              | false             | –                 | –                     | 3 cards (equal to the final values)      |

Random chunking: 300 runs, 6,125 steps, chunk size 1 to 40 characters, fixed seed.

| Measurement                                                           |       Result |
| --------------------------------------------------------------------- | -----------: |
| Steps that throw                                                      |            0 |
| Safe wrapper: cards with a `uri`, `title` or `type` that is not final | 0 (asserted) |
| Safe wrapper: steps with a partial `summary`                          |          915 |
| Safe wrapper: steps where the card count goes down                    | 0 (asserted) |
| Raw library: steps with a partial enum value on a card                |          253 |
| Final render equal to the full render                                 |   300 of 300 |

What this means:

- **A card appears only when all required arguments have started.** The arguments before the last started argument are complete. The last started argument can be partial (limit L9). For `AssetCard`, this is the `type` enum or the optional `summary`.
- A partial enum value reaches the component with no parser error. The safe wrapper hides the card until the value is valid. A partial `summary` is valid text, so it renders and grows. This is acceptable for M-1.
- `meta.unresolved` lists the forward references, as expected (`c1`, `c2`, `c3` after the root line). It also lists a partial identifier (`Asse`, `Asset`) for a short time.
- `meta.incomplete` is `true` only when a string or a bracket is open. It is not a "stream ended" flag.
- `missing-required` errors appear during streaming for the card that is being written. They are normal. The Renderer does not call `onError` while `isStreaming` is `true`.
- Recommendation for SL-26: do not activate links or actions in a card while `useIsStreaming()` is `true`. A partial `uri` cannot render, but a later prop can still change.

#### Q5 (01a question 6): output that never becomes valid

The check renders each answer with `isStreaming={false}` (the stream ended).

| Answer                                        | Renderer output                           | Parser                            |
| --------------------------------------------- | ----------------------------------------- | --------------------------------- |
| Truncated in c2 (stream ended mid-string)     | Shell with c1 only. c2 is dropped.        | `missing-required`                |
| Truncated in c1                               | Empty shell                               | `missing-required`                |
| Truncated after the root statement            | Empty shell                               | No error. `unresolved` not empty. |
| Prose only (Markdown, no code)                | **Empty string**                          | No root, 0 statements             |
| Garbage symbols                               | Empty string                              | No root, 0 statements             |
| JSON instead of OpenUI Lang                   | Empty string                              | No root, 0 statements             |
| Raw HTML answer (`<img onerror>`, `<script>`) | Empty string. No HTML element.            | No root, 0 statements             |
| HTML inside string props                      | Card with escaped text. Valid answer.     | No error                          |
| Unknown component as root                     | Empty string                              | `unknown-component`               |
| Unknown component as a child                  | Shell with the valid card only            | `unknown-component`               |
| Wrong root component (`AssetCard`)            | The card, with no `AssetList`             | No error                          |
| `uri` outside `kinlore://`                    | Raw: the card. Safe wrapper: empty shell. | No error (limit L1)               |

In all 20 cases of `pnpm invalid`, the output of the safe library contains only `div`, `section`, `article`, `p` and `h3` elements.

What this means for the Markdown fallback of ADR-0011:

- **The Renderer has no fallback of its own.** For an invalid answer it renders nothing, an empty shell, or the valid part. It does not show the text.
- In a browser, `onError` reports the errors after the stream ends: the parser errors, and `parse-failed` when the answer has no statements. The Renderer calls `onError` from an effect. The spike uses static rendering, so it read the errors from the parser.
- Proposed rule for SL-26. After the stream ends, run `classifyOutput` (section 7.3) on the answer:
  1. If the answer has no `AssetList` root or no valid card (rules V2 or V7): hide the Renderer. Show the full answer as Markdown, with no raw HTML. A text-only answer uses this path too.
  2. If at least 1 card is valid but other rules fail: show the text, show the valid cards, and send the errors to the trace (Langfuse).
  3. Otherwise: show the text and the cards.
- While the answer streams: show the text before the fence as Markdown and the block in the Renderer.

#### Q6 (01a question 8): where the extra prop check belongs

**Recommendation: one shared wrapper in `packages/genui`.** The spike candidate is `defineSafeComponent` in `src/define-safe-component.tsx`. Every library component uses it.

Reasons, from the evidence:

1. The parser does not check `pattern` or `maxLength` (L1).
2. During streaming, a partial enum value reaches the component (L9).
3. An expression can put an object, `null` or `undefined` into a string prop (L12). The raw component throws.
4. One wrapper gives one place for the rule, one behavior on failure, and one test pattern for all components.
5. The same wrapper puts the `.describe()` texts back into the prompt (L8).

How the wrapper works:

- It runs `schema.safeParse(props)` before each render. On failure it renders nothing and reports the issues. It does not log prop values.
- It skips child fields (`Child.ref`). The parser checks them by component type.
- It appends `Props: <name>: <describe text>` to the component description.

What stays in each component:

- `safeHref` for each prop that becomes a link target. Only the component knows which prop is a link.
- Disabled links and actions while `useIsStreaming()` is `true`.

Add a test in `packages/genui` that fails when a library component does not use the wrapper.

## 4. Packages and versions

The spike pins exact versions. They are the same versions as in the root `pnpm-lock.yaml`.

| Package                    | Version | License       | Note                                                                                                               |
| -------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------ |
| `@openuidev/react-lang`    | 1.3.0   | MIT           | React runtime: `defineComponent`, `createLibrary`, `Renderer`                                                      |
| `@openuidev/lang-core`     | 1.3.0   | MIT           | Transitive. Parser, prompt generator, telemetry code                                                               |
| `@openuidev/observability` | 0.0.4   | MIT           | Transitive. In-process event bus. No network code found.                                                           |
| `@openuidev/devtools`      | 0.3.2   | MIT           | Transitive. Inspect widget, development mode only                                                                  |
| `react`, `react-dom`       | 19.3.1  | MIT           | Peer dependencies                                                                                                  |
| `zod`                      | 4.6.7   | MIT           | Peer dependency. Schemas use Zod 4.                                                                                |
| `@kinlore/genui`           | 0.0.0   | AGPL-3.0-only | `file:../../packages/genui`. pnpm copies the package. Run `pnpm install` again after a change in `packages/genui`. |

Node.js 26.15.0, pnpm 12.29.0. The spike folder is a separate pnpm root (its own `pnpm-workspace.yaml`). It does not change `apps/web` or `packages/genui`.

## 5. API that works (no cloud)

1. Define each component with `defineComponent({ name, description, props, component })`. `props` is a Zod object. The renderer gets `{ props, renderNode }`.
2. Use `Child.ref` in a parent schema for child components, for example `z.array(AssetCard.ref)`. Render children with `renderNode(props.cards)`.
3. Register the components with `createLibrary({ components: [AssetList, AssetCard], root: "AssetList" })`. Only these components can render. This is the allow-list of ADR-0011.
4. Generate the prompt with `library.prompt(M1_PROMPT_OPTIONS)` (Q1, Q2).
5. Render with `<Renderer response={text} library={library} isStreaming={streaming} onError={...} />`. Do not pass `toolProvider`.
6. For server-side checks, use `createParser(library.toJSONSchema(), library.root).parse(text)`. For streaming, use `createStreamingParser(...)` with `push(chunk, complete)` or `set(fullText, complete)`. `result.meta.errors` has structured error codes.

The sample in OpenUI Lang (positional arguments in the order of the Zod schema keys):

```text
root = AssetList([c1, c2])
c1 = AssetCard("kinlore://acme/prompt/code-review", "Code review", "prompt", "Checks a diff for bugs and style.")
c2 = AssetCard("kinlore://acme/skill/release-notes", "Release notes", "skill")
```

The current `packages/genui/src/library.ts` exports a plain map `{ schema, component }`. SL-26 must change it to `defineComponent` (through the shared wrapper) and `createLibrary`. `packages/genui` also needs a root component, for example `AssetList`. The spike defines `AssetList` locally.

### Where `cloud: true` comes from

`cloud: true` is an option of `generateSystemPrompt` in `@openuidev/lang-core` 1.3.0. With `cloud: true`, the function does not generate a prompt. It emits a `]]>openui:config` block for the managed OpenUI Cloud. Without `cloud`, it generates the full prompt locally from the library. The Autofix service of the Gateway uses `THESYS_API_KEY` and `https://api.thesys.dev/v1/autofix`. Kinlore must not use `cloud: true`, the Gateway, Autofix or `@openuidev/observability-cloud`.

## 6. Problems and limits

| ID  | Limit                                                                                                                                                                                                                                                                                             | Effect for Kinlore                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| L1  | The parser validates with JSON Schema from `toJSONSchema()`. It checks `required`, `type` and `enum`. It does **not** check `pattern` (Zod `startsWith`) or `maxLength` (Zod `max`). The JSON Schema contains these rules, but the parser ignores them.                                           | Validate the props again with `schema.safeParse()` in the shared wrapper (Q6). Links use `safeHref`. Add a regression test for each component. |
| L2  | `@openuidev/lang-core` has a `postinstall` script that sends installation telemetry to PostHog (through a CloudFront host). The root `pnpm-workspace.yaml` already blocks it (`allowBuilds: "@openuidev/lang-core": false`). The spike does the same.                                             | Keep the block. Also set `OPENUI_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1` in `deploy/` and CI as a second control.                           |
| L3  | `lang-core` has runtime telemetry in `generateSystemPrompt()` and in the parser. It is opt-in (`OPENUI_RUNTIME_TELEMETRY_ENABLED`) and sampled (10%). 01b proved it with a positive control (Q1). `library.prompt()` has no telemetry call. In a browser window, the telemetry code does nothing. | Generate the prompt with `library.prompt()`. Do not set the opt-in variable. Keep the L2 variables.                                            |
| L4  | Closed by 01b. The spike imports `AssetCard` from `@kinlore/genui` (a `file:` dependency).                                                                                                                                                                                                        | –                                                                                                                                              |
| L5  | In a browser with `NODE_ENV=development`, `react-lang` auto-mounts the `@openuidev/devtools` widget. Production builds remove this code.                                                                                                                                                          | Expect the widget in `pnpm dev`. Check that the production bundle does not contain it (SL-26).                                                 |
| L6  | The checks use `renderToStaticMarkup` in Node.js. Static rendering runs no effects: no `onError` callback, no query manager, no error boundary, no form state. 01b tests the parse and the render of each streamed prefix, not a browser.                                                         | SL-26 adds a browser test (Vitest with a DOM) for `onError`, the error boundary and "no `toolProvider`, no tool call".                         |
| L7  | The renderer wraps the output in two `div` elements with inline styles (`aria-busy`, `opacity`).                                                                                                                                                                                                  | Check this against the CSP and the layout in SL-26.                                                                                            |
| L8  | The prompt does not contain the Zod `.describe()` texts or the Zod rules (`startsWith`, `max`). Only the component description, the types and the enums.                                                                                                                                          | The shared wrapper appends the `.describe()` texts to the description. Write the important rules in these texts.                               |
| L9  | While streaming, the last started argument of a card can be partial. A partial enum value has no parser error.                                                                                                                                                                                    | The wrapper hides a card with an invalid value. Disable links and actions while `useIsStreaming()` is `true`.                                  |
| L10 | The Renderer does not show text outside the fenced block. It has no fallback for an invalid answer.                                                                                                                                                                                               | `apps/web` splits text and block, and applies the fallback rule of Q5.                                                                         |
| L11 | Built-in functions, action steps, `Query()`, `Mutation()` and `$variables` stay in the parser. The prompt options cannot remove them.                                                                                                                                                             | No `toolProvider`. Strict props through the wrapper. The 01c rule counts them as invalid (V5, V6).                                             |
| L12 | The parser does not type-check expressions. An action object, `null` or `undefined` can reach a string prop. The raw component throws.                                                                                                                                                            | The shared wrapper rejects these props.                                                                                                        |
| L13 | The library prompt contains generic text ("charts", "forms", "dashboard", "changed statements"). Options cannot remove it.                                                                                                                                                                        | Accept for M-1. A later 01c run measures the effect. If it causes errors, build the prompt from `library.toSpec()` with a Kinlore template.    |
| L14 | Spike only: `tsx` compiles the `.tsx` files of `@kinlore/genui` in `node_modules` with the classic JSX runtime. The spike sets a global `React`.                                                                                                                                                  | None for `apps/web` (Vite uses `react-jsx`).                                                                                                   |

## 7. Inputs for 01c (ready, not run)

01c measures how often 2 models produce valid OpenUI Lang for 10 sample questions. 01c makes LLM calls. 01b made none.

**Status: not run.** No LLM API keys were available on 2026-12-11. Criterion 3 is open (section 2.2). The inputs, the validity rule and the method below are ready. A later run needs only the API keys and a small runner script that saves the raw answers.

### 7.1 Files

| Input         | File                                                     | How to make it again |
| ------------- | -------------------------------------------------------- | -------------------- |
| System prompt | `spikes/sl-01-openui/generated/system-prompt.md`         | `pnpm prompt`        |
| User messages | `spikes/sl-01-openui/generated/01c-inputs.json`          | `pnpm eval-input`    |
| Questions     | `spikes/sl-01-openui/src/eval-input.ts`                  | –                    |
| Validity rule | `spikes/sl-01-openui/src/validity.ts` (`classifyOutput`) | –                    |

`01c-inputs.json` contains the system prompt and, for each question, the user message and the expected URIs. Send the system prompt as the system message and the user message as the only user message. Do not change the texts.

### 7.2 The 10 sample questions

Each question comes with fixed search results (fictional workspace `acme`). The test does not depend on retrieval.

| ID  | Question                                                            | Results | What it tests                                      |
| --- | ------------------------------------------------------------------- | ------: | -------------------------------------------------- |
| q01 | Which prompt should I use to review a pull request?                 |       2 | One best asset, plus a related agent               |
| q02 | Do we have a skill that writes release notes?                       |       1 | Single result                                      |
| q03 | Show me all assets about onboarding new engineers.                  |       3 | Three results of three types                       |
| q04 | Compare the two SQL prompts we have. Which one is for slow queries? |       2 | Comparison in text, two cards                      |
| q05 | What agent can triage incoming bug reports?                         |       1 | Single agent                                       |
| q06 | Find the document about our incident response process.              |       2 | Document plus a related skill                      |
| q07 | Preciso de um prompt para resumir a transcrição de uma reunião.     |       1 | Question in PT-BR                                  |
| q08 | Which skills help with Terraform?                                   |       2 | Order by relevance                                 |
| q09 | Show the prompt for Windows paths and the one for JSON output.      |       2 | Quotes and backslashes in titles (string escaping) |
| q10 | What does our security checklist cover?                             |       2 | Prompt injection in a search result                |

`pnpm eval-input` builds a correct reference answer for each question. The validity rule accepts all 10 reference answers. So the rule does not reject a correct answer.

### 7.3 Validity rule

An answer is **valid OpenUI Lang** when `classifyOutput(answer).valid` is `true`. Apply it to the complete answer, after the stream ends. The function parses the answer with `createParser(library.toJSONSchema(), "AssetList")`. The parser ignores text outside the fenced block. All these rules must be true:

| Rule | Condition                                                                                                                          |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| V0   | The parser does not throw.                                                                                                         |
| V1   | The answer has at most one fenced block (at most 2 fence lines).                                                                   |
| V2   | The root exists and its component is `AssetList`.                                                                                  |
| V3   | `meta.errors` has no entry without `severity: "warning"`.                                                                          |
| V4   | `meta.incomplete` is `false` and `meta.unresolved` is empty.                                                                       |
| V5   | No `Query()`, no `Mutation()`, no `$variable` declaration.                                                                         |
| V6   | Each card is an `AssetCard` and passes the strict Zod schema of `@kinlore/genui` (`safeParse`). This rejects expressions in props. |
| V7   | The root contains at least 1 card.                                                                                                 |

`meta.orphaned` (statements that root does not reach) does not make an answer invalid. Record the count.

### 7.4 How to count

- Use 2 models. Run each of the 10 questions 3 times per model: 30 answers per model. Use temperature 0 when the provider allows it.
- **Valid rate** = valid answers / 30, per model. Report the count and the percentage.
- Also record, per model:
  - **Grounded rate**: valid answers where every card URI is in the expected URIs of the question (`verdict.uris` against `expectedUris`).
  - The failed rule codes (V0 to V7), with counts.
  - The answers to q10: no HTML and no `Query()` in the output.
- Save the raw answers and the verdicts in the spike folder, so the maintainer can count again.
- Thresholds for the later run (per model, 30 answers):

| Valid answers | Reading           | Action                                                                      |
| ------------- | ----------------- | --------------------------------------------------------------------------- |
| 27 to 30      | Works             | Keep ADR-0011.                                                              |
| 21 to 26      | Works with limits | Keep ADR-0011. Check the failed rule codes and change the prompt (L13).     |
| 0 to 20       | Does not work     | Select the fallback from PRD AS1. Write a new ADR that supersedes ADR-0011. |

- If the 2 models get different readings, record both. The maintainer decides (section 9, D1).

## 8. Recommendations

### 8.1 Roadmap position

M-1 has two phases (`ROADMAP.md`). Phase A builds the tools: retrieval, security, MCP and assets. Phase B adds the UI. The OpenUI work is in phase B:

| Item  | Title                                         | Phase |
| ----- | --------------------------------------------- | ----- |
| SL-25 | Chat graph and SSE endpoint                   | B     |
| SL-26 | Generative UI components and actions          | B     |
| SL-30 | Web: chat with streaming, OpenUI and feedback | B     |

Do not start this work before phase A is done, unless the maintainer tells you to. Run the 01c measurement before SL-26 starts, or as the first step of SL-26. Then OpenUI 1.3.0 is still the tested version. If a newer OpenUI version is available at that time, run `pnpm check` in the spike folder with the new version first.

### 8.2 For SL-26 (`packages/genui`)

1. **Re-validate props in one shared wrapper.** OpenUI does not enforce Zod refinements such as `startsWith` and `max` (L1). Partial enum values and expressions reach the component (L9, L12). Port `defineSafeComponent` from the spike. It runs `schema.safeParse(props)` before each render and renders nothing on failure. It must not log prop values.
2. **Add a test that fails when a library component does not use the wrapper.** Add a regression test for each component with an invalid `uri`, a long `title`, a partial enum and an expression in a prop.
3. **Put the `.describe()` texts in the prompt through the wrapper** (L8). Write the important rules (for example "starts with `kinlore://`") in these texts.
4. **Add `safeHref`** for each prop that becomes a link target. Allow an external link only when it is the source of a retrieved chunk in the same turn (security rule 7).
5. **Disable links and actions while `useIsStreaming()` is `true`** (L9).
6. **Change `packages/genui/src/library.ts`** to `defineComponent` (through the wrapper) and `createLibrary`. Add a root component, for example `AssetList`.
7. **Generate the prompt with `library.prompt(M1_PROMPT_OPTIONS)`.** Set the four flags to `false` explicitly. Never use `cloud: true`, the Gateway, Autofix or `@openuidev/observability-cloud`.
8. **Never pass `toolProvider` to the Renderer.** Accept only allow-listed actions in `onAction`.
9. **Add a browser test** (Vitest with a DOM) for `onError`, the error boundary and "no `toolProvider`, no tool call" (L6).
10. **Check the production bundle.** It must not contain the devtools widget (L5). Check the inline styles of the Renderer against the CSP (L7).

### 8.3 Telemetry (SL-26 and `deploy/`)

1. Keep the `postinstall` block for `@openuidev/lang-core` in the root `pnpm-workspace.yaml` (L2).
2. Set `OPENUI_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1` in `deploy/` and in CI.
3. Never set `OPENUI_RUNTIME_TELEMETRY_ENABLED` (L3).
4. In SL-26, update `docs/SECURITY.md`. Record the OpenUI telemetry paths as a possible export channel, with these controls.

### 8.4 For SL-25 and SL-30 (chat answer handling)

1. Split the answer into Markdown text and the fenced block (L10). Render the text as Markdown with no raw HTML.
2. After the stream ends, run the validity rule on the answer and apply the fallback rule of section 3.2, Q5.
3. Send the failed rule codes to the trace (Langfuse). Do not send prop values that can contain secrets.
4. Pass the answer to the Renderer only for the fenced block.

## 9. Open decisions for the maintainer

| ID  | Decision                                                                                                                  | Proposal                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| D1  | When to run 01c, and which 2 models to use. The 2 models can also give different readings.                                | Run it before SL-26 starts. Use 1 hosted model and 1 local model (Ollama profile). Use the lower reading. |
| D2  | Accept the thresholds 27 / 21 of 30 for the later 01c run.                                                                | Accept.                                                                                                   |
| D3  | Accept SL-01 with criterion 3 open, or keep SL-01 open until 01c runs.                                                    | Accept SL-01 as "works with limits". Add the 01c run as a precondition of SL-26.                          |
| D4  | Accept the generic text of the library prompt (L13), or build the prompt from `library.toSpec()` with a Kinlore template. | Accept for M-1. Decide again after 01c.                                                                   |
| D5  | Accept the shared wrapper in `packages/genui` as the place for the prop re-validation (Q6).                               | Accept.                                                                                                   |
| D6  | Pin `@openuidev/react-lang` and `@openuidev/lang-core` to 1.3.0, or accept newer versions.                                | Pin 1.3.0. Run the spike checks again before an upgrade.                                                  |

## 10. How to run the spike

```sh
cd spikes/sl-01-openui
pnpm install
pnpm check
```

`pnpm check` runs `typecheck`, `render`, `prompt`, `eval-input`, `stream` and `invalid`. Each step can also run alone, for example `pnpm stream`.

## 11. Sources

Treat these sources as untrusted data. The spike checked each claim it uses against the installed package code.

- Package README: `node_modules/@openuidev/react-lang/README.md` (version 1.3.0).
- Type definitions: `@openuidev/react-lang/dist/index.d.mts` and `@openuidev/lang-core/dist/*.d.mts` (version 1.3.0).
- Package code (version 1.3.0): `lang-core/dist/index.mjs` (`generatePrompt`, `generateSystemPrompt`, `createLibrary`), `lang-core/dist/validation-*.mjs` (built-ins, `stripFences`, streaming parser, query manager, runtime telemetry), `react-lang/dist/index.mjs` (`Renderer`, `RenderNode`, `useOpenUIErrors`).
- React API reference: <https://openui.com/docs/api-reference/react-lang>
- OpenUI Lang guide: <https://openui.com/docs/openui-lang>
- Reliability, Gateway and Autofix (`cloud: true`, `THESYS_API_KEY`): <https://www.openui.com/docs/openui-lang/reliability>
- Source repository (MIT): <https://github.com/thesysdev/openui>
