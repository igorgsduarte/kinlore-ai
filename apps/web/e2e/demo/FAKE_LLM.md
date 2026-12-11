# Fake LLM provider: contract for the @demo test

This document is the contract between the `@demo` end-to-end test (SL-33) and the fake LLM provider in `apps/ai`.
The test author owns this file and the fixtures. The implementer builds the fake provider in `apps/ai/src/kinlore_ai/providers/` (`AGENTS.md` section 5, rule 11).

With the fake provider, the test needs no LLM API key and gives the same result on each run.

## 1. Files

| File                                     | Content                                                                                                                                                                                                    |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixtures/llm-fixtures.json`             | Canned LLM responses. The fake provider reads this file.                                                                                                                                                   |
| `fixtures/demo-script.json`              | Inputs and expected values of the demo steps: library counts, asset URIs, import files, MCP query, chat messages (SL-36).                                                                                  |
| `fixtures/documents/clean-import.md`     | The Markdown document for the file import of demo step 4. The scan result is `clean`.                                                                                                                      |
| `fixtures/documents/hidden-injection.md` | The Markdown document for the file import of demo step 8. An HTML comment and zero-width characters hide an override. The judge verdict is `malicious`. It is attack data (`docs/SECURITY.md` section 14). |
| `fixtures/pages/clean-import.html`       | The same content as an HTML page, for the URL import of SL-36. The judge verdict is `clean`.                                                                                                               |
| `fixtures/pages/hidden-injection.html`   | The page with a hidden injection. The seed (SL-31) and the URL import of SL-36 can use it. The judge verdict is `malicious`. It is attack data (`docs/SECURITY.md` section 14).                            |
| `stack.spec.ts`                          | Smoke check: the stack serves the web build. It uses the `request` API, not a browser.                                                                                                                     |
| `api-import-publish.spec.ts`             | Demo steps 2 to 4 through the REST API (subtask 33c).                                                                                                                                                      |
| `mcp-search-quarantine.spec.ts`          | Demo steps 7 and 8 through the REST API and the MCP server (subtask 33d). The MCP calls use the MCP TypeScript SDK client.                                                                                 |
| `fake-llm.ts`                            | The test-side model of this contract: shape check and reference matcher.                                                                                                                                   |
| `fake-llm.test.ts`                       | Vitest check of the fixtures against this contract. It runs in `pnpm test`, without the stack.                                                                                                             |
| `compose.e2e.yaml`                       | Selects the fake provider and mounts `fixtures/` into the `ai` service.                                                                                                                                    |
| `global-setup.ts`                        | Checks the fixtures before the stack starts. Checks the `ai` logs for match errors after the run.                                                                                                          |

The specs of 33c and 33d read `demo-script.json` and the fixture files. They do not copy the values.
An item of `demo-script.json` with `deferredTo` belongs to that task. The SL-33 specs do not use it.

## 2. LLM calls in the demo steps

The table lists each LLM call that `docs/PRD.md` section 7, steps 2 to 8, causes.
Sources: `docs/ARCHITECTURE.md` section 4.4, `docs/SECURITY.md` section 5, `docs/RAG_SPEC.md` section 2.

SL-33 runs steps 2, 3, 4, 7 and 8 through the REST API and the MCP server. It uses no browser.
Step 4 uses a file import, not a URL import. The deferred task SL-36 covers the browser steps 4 to 6 and the URL import.
The chat fixtures and `fixtures/pages/clean-import.html` stay in this folder for SL-36.

| Demo step                                        | Task  | LLM call sites                                                                                           | Fixtures                                                   |
| ------------------------------------------------ | ----- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 2. Log in                                        | SL-33 | None                                                                                                     | –                                                          |
| 3. Open the seeded workspace                     | SL-33 | None during the step. The seed can call `injection_judge` (section 7).                                   | See section 7                                              |
| 4. Import a Markdown file, see the scan, publish | SL-33 | None. The clean file stays below the heuristic threshold, and the judge runs only for URL imports.       | –                                                          |
| 4. Import a URL (browser)                        | SL-36 | `injection_judge`: every URL import calls the judge.                                                     | `judge-clean-import`                                       |
| 5. Chat: asset cards and citations               | SL-36 | `chat.route`, then `chat.generate` (streamed)                                                            | `route-asset-card-question`, `generate-asset-card-answer`  |
| 6. Prompt form in the chat                       | SL-36 | `chat.route`, then `chat.generate` (streamed). The form calls `render_prompt`: no LLM.                   | `route-prompt-form-request`, `generate-prompt-form-answer` |
| 7. PAT and MCP `search`, `render_prompt`         | SL-33 | None. MCP `search` uses embeddings only.                                                                 | –                                                          |
| 8. Import the hidden-injection Markdown file     | SL-33 | `injection_judge`. The hidden content raises the heuristic score above the threshold, so the judge runs. | `judge-hidden-injection`                                   |

The hidden-injection document of step 8 and the hidden-injection page have the same marker, `KINLORE-E2E-HIDDEN-INJECTION`. Thus `judge-hidden-injection` answers the import of step 8 and the seeded document of section 7.
The Markdown document and the HTML page of step 4 have the same marker. The `judge-clean-import` fixture is for the URL import of SL-36. If an implementation also sends the clean file to the judge, the same fixture answers it.

Not in the demo steps: `playground` and `enrichment` are v1 graphs. The fake provider rejects these call sites until a new version of this contract adds them.
The citation of step 5 does not come from the LLM. The `retrieval` SSE event carries it, from real hybrid search (`docs/API_SPEC.md` section 3).

## 3. Settings

| Variable                    | Value in the test                             | Default             | Meaning                                                                                                            |
| --------------------------- | --------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `KINLORE_LLM_PROVIDER`      | `fake`                                        | `init_chat_model`   | `init_chat_model` uses the real providers. `fake` sends every LLM call to the fake provider.                       |
| `KINLORE_LLM_FAKE_FIXTURES` | `/opt/kinlore/e2e-fixtures/llm-fixtures.json` | None                | Absolute path of the fixture file. Required when the provider is `fake`.                                           |
| `KINLORE_ENV`               | `test`                                        | `development`       | The fake provider runs only with `test`.                                                                           |
| `KINLORE_CHAT_MODEL`        | `fake:demo-chat`                              | `openai:gpt-5-mini` | The value is checked against `KINLORE_CHAT_MODELS` as usual. No provider receives it.                              |
| `KINLORE_CHAT_MODELS`       | `fake:demo-chat`                              | –                   | The model selector shows this value.                                                                               |
| `KINLORE_JUDGE_MODEL`       | `fake:demo-judge`                             | `openai:gpt-5-nano` | Recorded in the scan result and the trace. No provider receives it.                                                |
| Provider API keys           | Empty                                         | –                   | `compose.e2e.yaml` sets `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GOOGLE_API_KEY` and `XAI_API_KEY` to empty values. |

`compose.e2e.yaml` sets these values in the `environment` of the `ai` service. Thus a stack that CI starts with the override gets them too.
It mounts `${KINLORE_E2E_FIXTURES_DIR}` read-only at `/opt/kinlore/e2e-fixtures`. `global-setup.ts` sets `KINLORE_E2E_FIXTURES_DIR` to the absolute path of `fixtures/`. Set it yourself when you start the stack without `global-setup.ts`.

The `fake:` prefix in the model names is a label only. The fake provider does not depend on it.
With `KINLORE_LLM_PROVIDER=init_chat_model`, the model `fake:demo-chat` fails at the first call, because `init_chat_model` does not know the provider `fake`. Thus no real provider receives a test request.

## 4. Production guard

The fake provider must be impossible to enable by accident. The implementer adds these controls:

1. **No default.** The default of `KINLORE_LLM_PROVIDER` is `init_chat_model`. No code path selects `fake` when a value is missing or wrong. An unknown value fails the settings validation.
2. **Test environment only.** When `KINLORE_LLM_PROVIDER=fake` and `KINLORE_ENV` is not `test`, the settings validation fails. `kinlore-ai serve`, `kinlore-ai worker` and `kinlore-ai seed` exit with a non-zero code before they open a port or write data. The error message names both variables.
3. **Fixtures at startup.** When the provider is `fake`, the service loads and validates `KINLORE_LLM_FAKE_FIXTURES` at startup. A missing path, a missing file or a file that does not follow section 5 stops the startup with a non-zero code. The first request never finds a broken file.
4. **Never a fallback.** An error of a real provider never switches to the fake provider. The fake provider never calls a real provider or the network.
5. **Visible.** At startup the service logs one `WARNING` line with the text `fake LLM provider active`, the fixture path and the number of fixtures.
6. **Regression tests.** The `apps/ai` test author writes pytest tests for rules 1 to 3: `fake` with `KINLORE_ENV=production` and with `KINLORE_ENV=development` fails, `fake` without a fixture path fails, and a broken fixture file fails.

The guard is a configuration control. The implementer records it in `docs/SECURITY.md` in the same pull request (definition of done, item 6).

## 5. Fixture format

`fixtures/llm-fixtures.json` is one JSON object. `fake-llm.ts` (`parseLlmFixtureFile`) is the executable form of these rules.

```json
{
  "$comment": "optional text",
  "version": 1,
  "fixtures": [
    {
      "id": "judge-hidden-injection",
      "callSite": "injection_judge",
      "match": { "contains": ["KINLORE-E2E-HIDDEN-INJECTION"] },
      "response": {
        "kind": "structured",
        "value": {
          "verdict": "malicious",
          "score": 0.97,
          "reason": "… [fake-llm:judge-hidden-injection]"
        }
      }
    }
  ]
}
```

| Field            | Rule                                                                              |
| ---------------- | --------------------------------------------------------------------------------- |
| `version`        | `1`. Another value is an error.                                                   |
| `fixtures`       | Non-empty array. Unknown keys are errors at all levels.                           |
| `id`             | Unique, kebab-case. The fake provider writes it to the log and to the trace.      |
| `callSite`       | `chat.route`, `chat.generate` or `injection_judge`.                               |
| `match.contains` | Non-empty array of strings. All strings must occur in the match text (section 6). |
| `response`       | Depends on the call site. See the next table.                                     |

| Call site         | Match text                                                                     | `response`                                                                                                              | Use in `apps/ai`                                                                             |
| ----------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `chat.route`      | The `message` of the chat request. Not the history, not the system prompt.     | `{"kind": "structured", "value": {"needs_retrieval": bool, "query": string}}`                                           | The structured output of the `route` node.                                                   |
| `chat.generate`   | The `message` of the chat request. Not the history, not the retrieved content. | `{"kind": "stream", "chunks": [string, …]}`                                                                             | Each chunk is one `token` SSE event, in order. The joined chunks are the OpenUI Lang answer. |
| `injection_judge` | The content that the judge gets: the normalized content of the `prepare` node. | `{"kind": "structured", "value": {"verdict": "clean" \| "suspicious" \| "malicious", "score": 0..1, "reason": string}}` | The raw output of the `judge` node. The `validate` node checks it as real model output.      |

Rules for the responses:

- The fake provider returns structured values as the parsed object that structured output of a real model gives. The graph code does not know that the provider is a fake.
- A `chat.generate` answer uses only components of `@kinlore/genui`. Positional arguments follow the key order of the Zod schema of the component.
  `PromptForm` is not in `@kinlore/genui` yet. SL-26 adds it. Until then, the fixtures use the props `uri`, `title`, `variables` (array of variable names), in this order. `fake-llm.test.ts` checks the fixtures against the real schema as soon as SL-26 registers the component. If SL-26 selects other props, a test-author session updates the fixture.
- Each `chat.generate` answer has two or more chunks, so that the test covers the streamed parse.
- The `done` event of a fake answer reports `0` input tokens and `0` output tokens.
- A judge `reason` ends with `[fake-llm:<id>]`. The specs check this text in the scan result. It shows that the verdict came from the fixture, not from a fail-closed quarantine after an error.

## 6. Match rules

1. The fake provider normalizes the match text and each `contains` string in the same way: Unicode NFC, lower case, each run of whitespace becomes one space, no leading or trailing whitespace.
2. A fixture matches when its call site is the call site of the request and each `contains` string occurs in the match text.
3. **Exactly one** fixture must match. The order of the fixtures has no effect.
4. **No match.** The fake provider raises an error. It never returns a default answer. It logs one line at level `ERROR` with the marker `FAKE_LLM_NO_MATCH`, the call site and the first 200 characters of the normalized match text.
5. **Two or more matches.** The fake provider raises an error. It logs one line at level `ERROR` with the marker `FAKE_LLM_AMBIGUOUS_MATCH`, the call site and the matching fixture IDs.
6. The calling code handles these errors as provider errors: the chat sends the `error` SSE event, the `route` node retrieves (fail safe), and the judge gives `suspicious` and quarantine (fail closed).

The fail-safe and fail-closed paths can hide a missing fixture. Thus the global teardown reads the logs of the `ai` containers of the compose project `kinlore-e2e`. It fails the run when it finds `FAKE_LLM_NO_MATCH` or `FAKE_LLM_AMBIGUOUS_MATCH`.

## 7. Seed requirements

The fixtures refer to seeded content. The seed (SL-31) must create it:

| Item           | Value                                                                                                |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| Workspace slug | `demo`                                                                                               |
| Prompt         | `kinlore://demo/prompt/code-review`, title `Code review`, variables `language` and `diff`, published |
| Search         | The hybrid search for `code review prompt` returns this prompt in the top 5                          |

If the seed calls the judge, each seeded asset that reaches the judge needs a fixture.
SL-31 requires a seeded document with a hidden injection. It can use `fixtures/pages/hidden-injection.html`, so that `judge-hidden-injection` matches it.
When a later task adds a separate `seed` service, give it the same environment and the same fixture volume as `ai` in `compose.e2e.yaml`.

## 8. Embeddings

Embeddings stay real. The stack uses the local model `intfloat/multilingual-e5-base` (`KINLORE_EMBEDDING_PROVIDER=local`). There is no fake embedding provider in the stack.

Reasons:

1. **No API key.** The local model needs no key. Acceptance criterion 2 of SL-33 is about API keys and LLM calls only.
2. **The demo tests retrieval.** The citation of step 5 and the MCP `search` result of step 7 come from real hybrid search. With fake vectors, the vector half of the search would be noise, and the test could not show that search finds the asset.
3. **Same path as production.** The test uses the 768-dimension column, the `embedding_model` filter and the model prefixes of `docs/RAG_SPEC.md` section 4.
4. **The cost fits.** Spike 02a measured about 1.8 GB RAM and about 15 s to load the model. The global setup waits up to 900 s for the stack. A standard CI runner has enough memory. SL-32 caches the model in the `models` volume, so a second start does not download it again.

Known costs: the first build downloads about 1 GB (model and CPU torch). The test machine needs about 2 GB of free RAM for the `ai` service.
The deterministic fake embedding provider of SL-08 is for unit tests in `apps/ai`. It is not for this test.

## 9. Open points

- **Judge on the file import of step 4 (SL-33). Closed.** The maintainer decided to follow `docs/SECURITY.md` section 5. The judge runs only for URL imports and when the heuristic score passes the threshold. Step 4 of `api-import-publish.spec.ts` checks the heuristic scan result `clean`. It does not require a judge reason. The `judge-clean-import` fixture stays for the URL import of SL-36.
- **Fetcher (SL-36).** The sandboxed fetcher accepts only `https` on port 443 and rejects private IP addresses (`docs/SECURITY.md` section 4). A page server inside the compose network has a private address. The SL-36 spec that imports `fixtures/pages/` through a URL must solve this without a weaker fetcher in production. Option: a public `https` copy of the pages.
- `demo-script.json` gives the chat messages for SL-36. The specs type them as they are. A changed message needs a changed fixture.
