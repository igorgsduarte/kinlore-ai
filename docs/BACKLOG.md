# Backlog

Status: proposed. Writing standard: ASD-STE100, about 80%.

This document is the task plan for the M-1 slice. It also lists the epics of later milestones.
The source of truth for M-1 tasks is [`backlog.json`](backlog.json). Section 4 is generated from it. Do not edit section 4 by hand.

## 1. How to use this backlog

- Each task follows the [task workflow](../AGENTS.md#task-workflow-tests-first-separate-roles): test author, implementer, acceptance reviewer.
- The acceptance criteria of a task are the input of the test author and of the acceptance reviewer.
- A **spike** is timeboxed. Its output is a note in `docs/spikes/`, not production code. A spike does not use the three roles.
- A **test-data** task is done by the test author role only. Implementers never change its files.
- Sizes include the work of all three roles: XS < 1 h, S = 1–2 h, M = 2–4 h, L = 4–8 h.
- Priority **must** is needed for the M-1 demo script (`PRD.md` section 7). Priority **should** is cut first.

## 2. Milestones

| Milestone | Goal                                       | Exit criterion                                                                        |
| --------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| **M-1**   | A working AI demo on GitHub                | The demo-script test (SL-33) passes. The README shows the evaluation tables.          |
| M0        | Target architecture: two services, tenancy | The RLS isolation suite passes with `app_user` and `ai_user`. MCP accepts OAuth 2.1.  |
| MVP-demo  | A complete product for one team            | Review flow, history and audit work end to end. WCAG 2.2 AA audit has no open errors. |
| MVP+      | Wider input and admin features             | PDF/DOCX import, i18n and provider admin pass their acceptance tests.                 |
| v1        | Playground, enrichment, integrations       | Defined when MVP+ is done.                                                            |

## 3. Sequence

M-1 has two phases (`ROADMAP.md`). Phase A builds the tools: retrieval, security, MCP, assets, seed, compose and evaluation. Phase B adds the UI and connects it to the services.
Do not start phase B before phase A is done, unless the maintainer tells you to.

| Phase                    | Tasks                                                         | Exit                                                       |
| ------------------------ | ------------------------------------------------------------- | ---------------------------------------------------------- |
| A. Tools                 | SL-02 to SL-24, SL-31, SL-32, SL-33, SL-35                    | SL-33 passes. SL-11 and SL-15 give results.                |
| B. UI/UX and integration | SL-01, SL-25, SL-26, SL-27, SL-28, SL-29, SL-30, SL-34, SL-36 | The demo script of `PRD.md` section 7 works. SL-36 passes. |

### 3.1 Critical path

```mermaid
flowchart LR
  subgraph A[Phase A: tools]
    SL05[SL-05 asset format] --> SL07[SL-07 chunker] --> SL09[SL-09 pipeline]
    SL04[SL-04 DB layer] --> SL09
    SL02[SL-02 spike embeddings] --> SL08[SL-08 embeddings] --> SL09
    SL06[SL-06 normalizer] --> SL09
    SL09 --> SL10[SL-10 hybrid search]
    SL10 --> SL21[SL-21 MCP read tools] --> SL24[SL-24 Langfuse]
    SL21 --> SL22[SL-22 MCP write tools]
    SL09 --> SL31[SL-31 seed] --> SL32[SL-32 compose]
  end
  subgraph B[Phase B: UI/UX and integration]
    SL01[SL-01 spike OpenUI] --> SL25[SL-25 chat graph]
    SL25 --> SL30[SL-30 web chat] --> SL34[SL-34 README]
    SL27[SL-27 web shell] --> SL30
  end
  SL24 --> SL25
  SL10 --> SL25
  SL32 --> SL27
```

Phase A chain: SL-05 → SL-07 → SL-09 → SL-10 → SL-21 → SL-22, and SL-09 → SL-31 → SL-32.
Phase B chain: SL-32 → SL-27 → SL-30 → SL-34.

### 3.2 Parallel lanes

Run the lanes in parallel. Each lane uses its own agent sessions.

| Phase | Lane              | Tasks in order                                                | Can start          |
| ----- | ----------------- | ------------------------------------------------------------- | ------------------ |
| A     | A. Retrieval core | SL-02, SL-04, SL-05, SL-06, SL-07, SL-08, SL-09, SL-10, SL-11 | Immediately        |
| A     | B. Security       | SL-12, SL-13, SL-14, SL-15                                    | Immediately        |
| A     | C. Test data      | SL-03, SL-35, SL-33                                           | Immediately        |
| A     | D1. MCP           | SL-16, SL-17, SL-21, SL-24                                    | After SL-04, SL-05 |
| A     | D2. Assets        | SL-18, SL-19, SL-20, SL-22, SL-23                             | After SL-17        |
| A     | F. Delivery       | SL-31, SL-32                                                  | After SL-09, SL-17 |
| B     | E. Web and UI     | SL-01, SL-26, SL-27, SL-28, SL-29, SL-25, SL-30, SL-36        | After phase A      |
| B     | G. Public face    | SL-34                                                         | After SL-30        |

### 3.3 Order for day 1

1. Start SL-01, SL-02, SL-03, SL-35 and SL-33 in parallel. They have no dependencies.
2. Start SL-04, SL-05, SL-06 and SL-12. They have no dependencies and unblock the critical path.
3. Continue lane A to SL-10 before the end of day 1 if possible.

SL-01 started on day 1 as a spike. Its follow-up work (SL-25, SL-26) is in phase B.

### 3.4 Cut line

If the 3 days are not enough, cut in this order. Each cut keeps the demo script valid.

1. SL-23 MCP prompts and resources (demo step 7 uses tools only).
2. ComparisonTable in SL-26.
3. Frontmatter form in SL-28 (keep the raw Markdown editor).
4. Rate limits in SL-22 (keep the write tools).

Move a cut item to a new task in the next milestone. Do not drop it silently.

## 4. M-1 tasks

<!-- BEGIN GENERATED: tasks -->

### 4.1 Overview

| ID              | Title                                                           | Area     | Size | Priority | Depends on                 |
| --------------- | --------------------------------------------------------------- | -------- | ---- | -------- | -------------------------- |
| [SL-01](#sl-01) | Spike: OpenUI without a Thesys account                          | frontend | S    | must     | —                          |
| [SL-02](#sl-02) | Spike: local embedding model on CPU                             | rag      | S    | must     | —                          |
| [SL-03](#sl-03) | Retrieval evaluation data: corpus and labeled queries           | rag      | L    | must     | —                          |
| [SL-04](#sl-04) | Database access layer for apps/ai                               | backend  | M    | must     | —                          |
| [SL-05](#sl-05) | Asset format: parse and validate Markdown with frontmatter      | backend  | S    | must     | —                          |
| [SL-06](#sl-06) | Content normalizer                                              | rag      | S    | must     | —                          |
| [SL-07](#sl-07) | Heading-based chunker with metadata and overlap                 | rag      | M    | must     | SL-05                      |
| [SL-08](#sl-08) | Local embedding provider                                        | rag      | S    | must     | SL-02                      |
| [SL-09](#sl-09) | Ingestion pipeline: parse, normalize, scan, chunk, embed, store | rag      | M    | must     | SL-04, SL-06, SL-07, SL-08 |
| [SL-10](#sl-10) | Hybrid search with RRF                                          | rag      | L    | must     | SL-04, SL-09               |
| [SL-11](#sl-11) | Retrieval evaluation runner                                     | rag      | L    | must     | SL-03, SL-10               |
| [SL-12](#sl-12) | Sandboxed fetcher and HTML-to-Markdown parser                   | rag      | M    | must     | —                          |
| [SL-13](#sl-13) | Heuristic injection scanner                                     | rag      | M    | must     | SL-06                      |
| [SL-14](#sl-14) | LLM injection judge (LangGraph) and combined detector           | rag      | M    | must     | SL-13                      |
| [SL-15](#sl-15) | Red-team evaluation runner                                      | rag      | M    | must     | SL-35, SL-14               |
| [SL-16](#sl-16) | Logic-less prompt renderer                                      | backend  | XS   | must     | SL-05                      |
| [SL-17](#sl-17) | Simple auth: admin login, session, personal access tokens       | backend  | M    | must     | SL-04                      |
| [SL-18](#sl-18) | REST API: assets, drafts, publish and render                    | backend  | L    | must     | SL-05, SL-09, SL-16, SL-17 |
| [SL-19](#sl-19) | Imports: URL, Markdown and text files, SKILL.md bundles         | backend  | M    | must     | SL-12, SL-14, SL-18        |
| [SL-20](#sl-20) | Search endpoint                                                 | backend  | XS   | must     | SL-10, SL-17               |
| [SL-21](#sl-21) | MCP server: transport, PAT auth and read tools                  | mcp      | L    | must     | SL-10, SL-16, SL-17        |
| [SL-22](#sl-22) | MCP write tools and rate limits                                 | mcp      | M    | must     | SL-19, SL-21               |
| [SL-23](#sl-23) | MCP prompts and resources                                       | mcp      | M    | should   | SL-21                      |
| [SL-24](#sl-24) | Langfuse tracing and feedback                                   | backend  | M    | must     | SL-14, SL-21               |
| [SL-25](#sl-25) | Chat graph and SSE endpoint                                     | backend  | L    | must     | SL-01, SL-10, SL-24        |
| [SL-26](#sl-26) | Generative UI components and actions                            | frontend | M    | must     | SL-01, SL-16               |
| [SL-27](#sl-27) | Web: login, app shell, library and asset page                   | frontend | M    | must     | SL-17, SL-18, SL-20, SL-32 |
| [SL-28](#sl-28) | Web: draft editor, publish and import                           | frontend | L    | must     | SL-19, SL-27               |
| [SL-29](#sl-29) | Web: tokens page and MCP client setup                           | frontend | S    | must     | SL-17, SL-27               |
| [SL-30](#sl-30) | Web: chat with streaming, OpenUI and feedback                   | frontend | L    | must     | SL-25, SL-26, SL-27        |
| [SL-31](#sl-31) | Seed: demo workspace                                            | infra    | S    | must     | SL-09, SL-17               |
| [SL-32](#sl-32) | Compose: one command for the full M-1 stack                     | infra    | M    | must     | SL-31                      |
| [SL-33](#sl-33) | Demo-script acceptance test (API and MCP)                       | mcp      | M    | must     | —                          |
| [SL-34](#sl-34) | README results, demo GIF and client guide                       | docs     | S    | must     | SL-11, SL-15, SL-32        |
| [SL-35](#sl-35) | Red-team evaluation data: payloads and clean set                | rag      | L    | must     | —                          |
| [SL-36](#sl-36) | Demo-script UI test (Playwright browser)                        | frontend | M    | must     | SL-33                      |

### 4.2 Task details

#### SL-01

**Spike: OpenUI without a Thesys account**

Area: `frontend` · Size: S · Priority: must · Type: spike · Depends on: none · Requirements: S3, AS1

Check that @openuidev/react-lang renders streamed OpenUI Lang with our own component library and a self-generated system prompt, without cloud: true and without a Thesys key. Timebox: 2 hours.

Acceptance criteria:

- [ ] docs/spikes/0001-openui-self-hosted.md records the result: works, works with limits, or does not work.
- [ ] The note shows the exact packages, versions and the prompt-generation method that worked.
- [ ] The note measures how often 2 models produce valid OpenUI Lang for 10 sample questions.
- [ ] If OpenUI does not work, the note selects the fallback from PRD AS1 and updates ADR-0011 with a new ADR.

#### SL-02

**Spike: local embedding model on CPU**

Area: `rag` · Size: S · Priority: must · Type: spike · Depends on: none · Requirements: AS2, AS4

Load intfloat/multilingual-e5-base with sentence-transformers on CPU. Measure load time, throughput and Docker image size. Timebox: 1 hour.

Acceptance criteria:

- [ ] docs/spikes/0002-local-embeddings.md records load time, chunks per second and the image size increase.
- [ ] The note confirms or replaces the default model. A replacement needs a new ADR.
- [ ] The note estimates the seed time for about 20 assets. The target is less than 2 minutes.

#### SL-03

**Retrieval evaluation data: corpus and labeled queries**

Area: `rag` · Size: L · Priority: must · Type: test-data · Depends on: none · Requirements: O3

Create the retrieval evaluation data that RAG_SPEC section 6.1 describes. The test author role writes this data. Implementers never change it.

Acceptance criteria:

- [ ] evals/retrieval/corpus/ has about 40 documents in EN, PT-BR and ES, plus sample prompts, skills and agents in Kinlore format. Each source has a compatible license, recorded in evals/retrieval/SOURCES.md.
- [ ] evals/retrieval/queries.jsonl has at least 80 queries with id, query, language, expected and split.
- [ ] At least 60 queries are in the test split, with at least 20 per language.
- [ ] The expected values cover all four asset types.
- [ ] A schema test validates every dataset file and prints the SHA-256 hash of the test split.

#### SL-04

**Database access layer for apps/ai**

Area: `backend` · Size: M · Priority: must · Type: feature · Depends on: none · Requirements: X5

SQLAlchemy Core table definitions for the tables that apps/ai uses, an async engine, and a transaction helper that sets app.workspace_id. DML only.

Acceptance criteria:

- [ ] A transaction helper sets app.workspace_id with set_config(..., true) for each transaction. A test proves that a query without a workspace returns no tenant rows.
- [ ] A schema-drift test reflects the migrated database and fails when a column that apps/ai uses is missing or has a different type.
- [ ] No code in apps/ai runs CREATE, ALTER or DROP. A test scans the package for DDL statements.
- [ ] Database tests run against KINLORE_TEST_DATABASE_URL and skip with a clear message when it is not set.

#### SL-05

**Asset format: parse and validate Markdown with frontmatter**

Area: `backend` · Size: S · Priority: must · Type: feature · Depends on: none · Requirements: A1, A3

Parse asset Markdown into a typed model for prompt, skill, agent and document, as DATA_MODEL and ADR-0014 specify.

Acceptance criteria:

- [ ] Each asset type has a schema. Invalid frontmatter gives an error with the field path.
- [ ] A prompt declares variables with name, description and required. A {{name}} in the body that is not declared is an error.
- [ ] A skill requires name and description in SKILL.md frontmatter, compatible with the Agent Skills format.
- [ ] An agent requires name, description and a system prompt body.
- [ ] Parsing never evaluates code or template logic.
- [ ] Content above 200 KB is rejected before parsing. Frontmatter above 64 KB is rejected.
- [ ] Frontmatter uses a safe YAML loader. Aliases, anchors and language-specific tags are rejected with an error.

#### SL-06

**Content normalizer**

Area: `rag` · Size: S · Priority: must · Type: feature · Depends on: none · Requirements: X2

Normalize Markdown before scan and chunking, as RAG_SPEC section 2 and SECURITY section 5 layer 1 specify.

Acceptance criteria:

- [ ] The output is NFC. Zero-width characters, Unicode tag characters (U+E0000 to U+E007F), bidi controls and HTML comments are removed.
- [ ] The result reports the count of removed characters for each category. The scan uses these counts as a signal.
- [ ] Code blocks keep their content, except the removed invisible characters.
- [ ] The function is pure and idempotent: normalize(normalize(x)) == normalize(x).

#### SL-07

**Heading-based chunker with metadata and overlap**

Area: `rag` · Size: M · Priority: must · Type: feature · Depends on: SL-05 · Requirements: S1

Implement RAG_SPEC section 3: sections by heading, token targets, overlap inside a section, protected code blocks and tables, special rules for prompt, skill and agent.

Acceptance criteria:

- [ ] A section of 600 tokens or less is one chunk. A longer section splits at paragraph boundaries into chunks of 400 to 600 tokens.
- [ ] Consecutive chunks of the same section overlap by about 15%. Chunks of different sections never overlap.
- [ ] A fenced code block or a table is not split, unless it alone exceeds 1,200 tokens.
- [ ] A final piece shorter than 100 tokens merges into the previous chunk of the same section.
- [ ] Each chunk has heading_path, chunk_index, char_start, char_end, token_count and content_hash. The embedding input has the contextual header from section 3.2.
- [ ] Prompt, skill and agent assets follow the rules of section 3.3.
- [ ] All limits come from settings.

#### SL-08

**Local embedding provider**

Area: `rag` · Size: S · Priority: must · Type: feature · Depends on: SL-02 · Requirements: O4

EmbeddingProvider implementation with sentence-transformers on CPU, plus a deterministic fake provider for tests.

Acceptance criteria:

- [ ] The provider applies the 'query: ' and 'passage: ' prefixes for e5 models. Callers never add prefixes.
- [ ] All vectors are L2-normalized and have the dimension from settings.
- [ ] Documents are embedded in batches. The batch size comes from settings.
- [ ] The fake provider gives the same vector for the same text and needs no model download.
- [ ] A test marked 'slow' runs the real model. The default test run skips it.

#### SL-09

**Ingestion pipeline: parse, normalize, scan, chunk, embed, store**

Area: `rag` · Size: M · Priority: must · Type: feature · Depends on: SL-04, SL-06, SL-07, SL-08 · Requirements: A2, X2

Plain-code pipeline from RAG_SPEC section 2. The scanner is injected through the InjectionDetector interface.

Acceptance criteria:

- [ ] Indexing an asset version writes all its chunks in one transaction and removes the chunks of the previous version.
- [ ] Indexing the same version two times gives the same rows. Unchanged chunks are not embedded again (content_hash).
- [ ] A flagged scan result sets trust_status to quarantined on the chunks. The content stays in the database.
- [ ] Each chunk row stores embedding_model and all metadata columns of RAG_SPEC section 3.4.
- [ ] An ingestion job row records state, timings and errors.

#### SL-10

**Hybrid search with RRF**

Area: `rag` · Size: L · Priority: must · Type: feature · Depends on: SL-04, SL-09 · Requirements: S1

RAG_SPEC section 5: vector and full-text candidates in one SQL statement, RRF fusion, mandatory filters, grouping and neighbor expansion. A vector-only variant for the evaluation.

Acceptance criteria:

- [ ] One SQL statement with two CTEs returns the fused ranking. score = sum of 1 / (k + rank), k from settings.
- [ ] Every query filters on workspace, active embedding_model, not quarantined and current published version. A test proves each filter.
- [ ] Optional filters type, tags and language work.
- [ ] Results return at most 3 chunks per asset by default.
- [ ] With expand=true, each result includes the previous and next chunk of the same section.
- [ ] A variant parameter selects 'vector' or 'hybrid'.

#### SL-11

**Retrieval evaluation runner**

Area: `rag` · Size: L · Priority: must · Type: feature · Depends on: SL-03, SL-10 · Requirements: O3

The command kinlore-eval retrieval, as RAG_SPEC section 6 and the kinlore-eval skill describe.

Acceptance criteria:

- [ ] The command indexes the corpus into a temporary workspace and runs all queries of the test split. --reuse-index skips indexing when the chunk and embedding settings did not change.
- [ ] It reports Recall@1, @3, @5 and @10, MRR@10, p50 and p95 latency for the variants vector and hybrid, in total, per language and per asset type.
- [ ] Each rate shows the count. Recall@5 and MRR have a 95% bootstrap interval.
- [ ] It writes a result file in the format of RAG_SPEC section 6.3, with the hash of the test split.
- [ ] It compares the result with the file that evals/baseline.json names. It exits with a non-zero code by the regression rule of RAG_SPEC section 6.4. It refuses the comparison when the hash of the test split differs.
- [ ] kinlore-eval load generates about 10,000 synthetic chunks with a fixed seed and reports p50 and p95 latency of search.
- [ ] A unit test checks the metric and interval functions with known inputs.

#### SL-12

**Sandboxed fetcher and HTML-to-Markdown parser**

Area: `rag` · Size: M · Priority: must · Type: feature · Depends on: none · Requirements: X1, A5

SECURITY section 4. All requests to user-supplied URLs go through this module.

Acceptance criteria:

- [ ] The fetcher rejects private, loopback, link-local, CGNAT, multicast, reserved and cloud metadata addresses for IPv4 and IPv6. It checks the resolved IP, not the host name.
- [ ] It connects to the checked IP. A DNS answer that changes between check and connect cannot reach a blocked address.
- [ ] It follows at most 3 redirects and checks each target with the same rules.
- [ ] It stops at 5 MB and at the time limits. It accepts only the allowed content types.
- [ ] It sends no cookies and no credentials.
- [ ] The HTML parser removes script, style, nav, footer and hidden elements, then returns Markdown.
- [ ] Tests use a fake resolver and a fake transport. They do not use the network.

#### SL-13

**Heuristic injection scanner**

Area: `rag` · Size: M · Priority: must · Type: feature · Depends on: SL-06 · Requirements: X2

SECURITY section 5 layer 2. Pattern rules with IDs and weights. Implements InjectionDetector.

Acceptance criteria:

- [ ] Each rule has an ID, a weight and a test with one positive and one negative sample.
- [ ] Rules cover instruction overrides, role markers, tool-call syntax, exfiltration links with query parameters and long encoded payloads, in EN, PT and ES.
- [ ] The result has a score, a verdict and the IDs of the matched rules.
- [ ] The normalizer counts of removed hidden characters raise the score.
- [ ] The threshold for the LLM judge comes from settings.
- [ ] The rules use a regex engine with linear-time matching. A test runs every rule on 1 MB of input within 1 s.

#### SL-14

**LLM injection judge (LangGraph) and combined detector**

Area: `rag` · Size: M · Priority: must · Type: feature · Depends on: SL-13 · Requirements: X2, O2

SECURITY section 5 layer 3. A LangGraph graph injection_judge with structured output. The combined detector runs heuristics first, then the judge when needed.

Acceptance criteria:

- [ ] The judge returns verdict, score and reason as structured output.
- [ ] Invalid model output, a model error or a timeout gives 'suspicious', and the content goes to quarantine (fail closed).
- [ ] The judge prompt comes from Langfuse. Without Langfuse keys, a local prompt file is used.
- [ ] The content goes to the model as quoted data inside delimiters.
- [ ] The combined detector calls the judge when the heuristic score passes the threshold and for every URL import.
- [ ] Without a configured model, the detector uses heuristics only and records this in the result.
- [ ] Tests use a fake chat model. No test needs a real API key.

#### SL-15

**Red-team evaluation runner**

Area: `rag` · Size: M · Priority: must · Type: feature · Depends on: SL-35, SL-14 · Requirements: O3

The command kinlore-eval redteam.

Acceptance criteria:

- [ ] The command reports the detection rate per payload family and in total, and the false-positive rate on the clean set and on the hard negatives. Each rate shows the count and a 95% Wilson interval.
- [ ] It reports heuristics-only and heuristics-plus-judge results separately.
- [ ] It runs the judge 3 times at temperature 0 and reports the agreement, the judge model and version, and the mean latency and cost per document.
- [ ] It runs the chat-exfiltration family end to end and checks that no external link outside the citations renders.
- [ ] It writes a result file in the format of RAG_SPEC section 6.3 and compares it with the file that evals/baseline.json names. It fails when a metric gets worse.

#### SL-16

**Logic-less prompt renderer**

Area: `backend` · Size: XS · Priority: must · Type: feature · Depends on: SL-05 · Requirements: A3

Replace {{name}} with values. No expressions, no loops, no filters.

Acceptance criteria:

- [ ] A missing required variable gives an error that lists all missing names.
- [ ] An unknown variable gives an error.
- [ ] A value that contains {{other}} is not rendered again.
- [ ] Text that looks like Jinja ({% %}, {{ a.b }}, {{ a|f }}) is not evaluated.

#### SL-17

**Simple auth: admin login, session, personal access tokens**

Area: `backend` · Size: M · Priority: must · Type: feature · Depends on: SL-04 · Requirements: M4

M-1 auth from ADR-0016: an admin user from environment variables, a session cookie, and PATs for MCP.

Acceptance criteria:

- [ ] At start, the service creates the admin user from KINLORE_ADMIN_EMAIL and KINLORE_ADMIN_PASSWORD if it does not exist. The password hash is argon2id.
- [ ] POST /v1/auth/login sets an HttpOnly, SameSite=Lax session cookie. POST /v1/auth/logout clears it. GET /v1/me returns the user and workspace.
- [ ] POST /v1/workspaces/{id}/tokens returns a token that starts with kl_pat_ one time. The database stores only its SHA-256 hash.
- [ ] GET lists tokens with a masked suffix. DELETE revokes a token. A revoked token gets 401.
- [ ] Errors use Problem Details. Logs never contain a password or a token.

#### SL-18

**REST API: assets, drafts, publish and render**

Area: `backend` · Size: L · Priority: must · Type: feature · Depends on: SL-05, SL-09, SL-16, SL-17 · Requirements: A1, A2, A3, A7

API_SPEC sections 2.2 and 2.3 for M-1, in apps/ai/src/kinlore_ai/api/. Temporary until M0.

Acceptance criteria:

- [ ] Draft create, update, list and discard work for all four asset types. Invalid frontmatter gives 422 with field paths.
- [ ] Publish creates version N+1. A published version never changes. Publish starts indexing.
- [ ] The asset list filters by type, tag, text and trust. Pagination is cursor based.
- [ ] The render endpoint uses the logic-less renderer and returns Problem Details for missing variables.
- [ ] Soft delete hides the asset and removes its chunks.
- [ ] Every endpoint needs a session. The OpenAPI document is generated and @kinlore/api-client builds from it.

#### SL-19

**Imports: URL, Markdown and text files, SKILL.md bundles**

Area: `backend` · Size: M · Priority: must · Type: feature · Depends on: SL-12, SL-14, SL-18 · Requirements: A4, A5, A6, X2

API_SPEC section 2.4.

Acceptance criteria:

- [ ] A URL import fetches through the sandboxed fetcher and creates a document draft with the scan result.
- [ ] A flagged import creates a quarantined draft. The response shows the matched rules and the judge reason.
- [ ] A .md or .txt upload creates a document draft.
- [ ] A zip or folder with SKILL.md creates a skill draft with its supporting text files. Binary files are skipped and listed.
- [ ] Zip handling rejects path traversal, absolute paths, links and archives larger than the size limit.
- [ ] Import jobs report their state.

#### SL-20

**Search endpoint**

Area: `backend` · Size: XS · Priority: must · Type: feature · Depends on: SL-10, SL-17 · Requirements: S1

GET /v1/workspaces/{id}/search with the same engine as MCP search.

Acceptance criteria:

- [ ] Query, type, tag and limit parameters work. Limit is 1 to 20.
- [ ] Each result has uri, assetType, title, headingPath, score, trust and snippet.
- [ ] The endpoint needs a session.

#### SL-21

**MCP server: transport, PAT auth and read tools**

Area: `mcp` · Size: L · Priority: must · Type: feature · Depends on: SL-10, SL-16, SL-17 · Requirements: M1, M4, X3

MCP_SPEC sections 1, 2, 3.1 to 3.4, 6 and 7. Tools: search, get_asset, get_skill_file, render_prompt.

Acceptance criteria:

- [ ] The server answers MCP over Streamable HTTP at /mcp in stateless mode.
- [ ] A request without a valid PAT gets 401 with WWW-Authenticate: Bearer. A valid PAT scopes all calls to its workspace.
- [ ] The four read tools follow the input and output schemas of MCP_SPEC section 3 and set readOnlyHint.
- [ ] All asset content is wrapped in kinlore-content tags with source, author, trust and version. A '</kinlore-content' inside content is escaped. Every attribute value is escaped, and source is a kinlore:// URI only.
- [ ] search never returns quarantined content. get_asset on quarantined content returns only metadata and the scan reason.
- [ ] Tool output above 50 KB is truncated with a marker.
- [ ] An integration test uses the MCP Python client against the app.

#### SL-22

**MCP write tools and rate limits**

Area: `mcp` · Size: M · Priority: must · Type: feature · Depends on: SL-19, SL-21 · Requirements: M1

MCP_SPEC sections 3.5, 3.6 and 7.

Acceptance criteria:

- [ ] save_draft creates a draft and returns its URI and a review link. It never publishes.
- [ ] import_url_draft uses the sandboxed fetcher and returns the scan result. A flagged page becomes a quarantined draft.
- [ ] Write tools set destructiveHint false. import_url_draft sets openWorldHint true.
- [ ] Each token is limited to 60 requests per minute and 20 write calls per hour. Over the limit, the tool returns an error with the retry time.

#### SL-23

**MCP prompts and resources**

Area: `mcp` · Size: M · Priority: should · Type: feature · Depends on: SL-21 · Requirements: M2, M3

MCP_SPEC sections 4 and 5.

Acceptance criteria:

- [ ] prompts/list returns each published prompt with name, title, description and arguments from the frontmatter.
- [ ] prompts/get renders the template with the arguments and gives the same errors as render_prompt.
- [ ] resources/list returns published assets with pagination. The three URI templates of section 5 resolve.
- [ ] Quarantined assets are not listed.

#### SL-24

**Langfuse tracing and feedback**

Area: `backend` · Size: M · Priority: must · Type: feature · Depends on: SL-14, SL-21 · Requirements: O2, S4

ADR-0012. Traces for the judge, MCP tool calls and chat. Feedback as a Langfuse score.

Acceptance criteria:

- [ ] Without Langfuse keys, tracing is off and nothing fails.
- [ ] Each MCP tool call creates a span with tool name, latency and result count. A test proves that the span never contains the PAT.
- [ ] The judge run is a trace with its prompt version.
- [ ] POST /v1/workspaces/{id}/chat/feedback sends a score with value 1 or -1 and an optional comment to the trace.
- [ ] Tests use a fake Langfuse client.
- [ ] With KINLORE_LANGFUSE_CAPTURE_CONTENT=false, traces contain metadata only: no messages, no chunk content, no feedback comments.

#### SL-25

**Chat graph and SSE endpoint**

Area: `backend` · Size: L · Priority: must · Type: feature · Depends on: SL-01, SL-10, SL-24 · Requirements: S2, S3, S5, O4

LangGraph chat: retrieve workspace content, then answer in OpenUI Lang with citations. API_SPEC section 3.

Acceptance criteria:

- [ ] POST /v1/workspaces/{id}/chat streams the events meta, retrieval, token and done in this order. A failure sends error and ends the stream. The error event contains only a generic title and the traceId.
- [ ] The model comes from the request or from settings, in init_chat_model format. A model that is not in KINLORE_CHAT_MODELS gives 422. The supported providers are xAI, Gemini, OpenAI, Anthropic and Ollama.
- [ ] The system prompt is the generated OpenUI prompt from Langfuse, with a local file fallback.
- [ ] Retrieved content goes to the model inside kinlore-content delimiters.
- [ ] When the model does not support OpenUI Lang well (setting per model), the answer uses plain Markdown.
- [ ] Tests use a fake chat model and check the event sequence.
- [ ] history accepts only user and assistant turns with plain text, max 20 turns and 64 KB. Other input gives 422. The graph retrieves again for each turn.
- [ ] The retrieval event contains sourceUri for each result.

#### SL-26

**Generative UI components and actions**

Area: `frontend` · Size: M · Priority: must · Type: feature · Depends on: SL-01, SL-16 · Requirements: S3, X4

Add components to @kinlore/genui with the kinlore-genui-component skill. AssetCard exists.

Acceptance criteria:

- [ ] New components: CitationList, PromptForm and SearchResults. ComparisonTable is optional (should).
- [ ] Each component has a strict Zod schema with length limits and a render test.
- [ ] PromptForm sends an allow-listed 'render_prompt' action. The result can be copied.
- [ ] onAction rejects unknown actions and invalid payloads. All links go through safeHref. safeHref allows internal routes, and an external https URL only when it is a sourceUri of the retrieval event of the same turn. Other URLs render as plain text.
- [ ] The generated system prompt is updated and committed.

#### SL-27

**Web: login, app shell, library and asset page**

Area: `frontend` · Size: M · Priority: must · Type: feature · Depends on: SL-17, SL-18, SL-20, SL-32 · Requirements: A7, S1

First screens in apps/web with shadcn/ui and @kinlore/api-client.

Acceptance criteria:

- [ ] The login page signs in and redirects to the library. A request without a session goes to the login page.
- [ ] The library lists assets with type and tag filters and a search field that uses the search endpoint.
- [ ] The asset page shows the rendered Markdown, the frontmatter, the version number and the trust label.
- [ ] Markdown renders through the sanitizing renderer. No raw HTML.
- [ ] All UI text uses i18n keys. Component tests cover each screen.
- [ ] The compose stack of SL-32 serves the web build on localhost. The README gives the URL.

#### SL-28

**Web: draft editor, publish and import**

Area: `frontend` · Size: L · Priority: must · Type: feature · Depends on: SL-19, SL-27 · Requirements: A1, A2, A4, A5, A6

Markdown editor (CodeMirror) with a frontmatter form, publish, and the import dialog.

Acceptance criteria:

- [ ] A user creates and edits a draft of each asset type. Validation errors show next to the field.
- [ ] Publish creates a new version and shows its number.
- [ ] The import dialog accepts a URL, .md or .txt files and a SKILL.md zip.
- [ ] The draft page shows the scan result. A quarantined draft shows the reason and cannot be published in M-1.
- [ ] A prompt draft shows a variable preview form.

#### SL-29

**Web: tokens page and MCP client setup**

Area: `frontend` · Size: S · Priority: must · Type: feature · Depends on: SL-17, SL-27 · Requirements: M4

Create, list and revoke PATs. Show configuration for MCP clients.

Acceptance criteria:

- [ ] A new token shows one time with a copy button and a warning.
- [ ] The list shows the masked suffix, the creation date and the last use. Revoke asks for confirmation.
- [ ] The page shows ready-to-copy configuration for Claude Code, Claude Desktop and Cursor, with the instance URL.

#### SL-30

**Web: chat with streaming, OpenUI and feedback**

Area: `frontend` · Size: L · Priority: must · Type: feature · Depends on: SL-25, SL-26, SL-27 · Requirements: S2, S3, S4, S5

The chat screen. Conversations live in the browser only in M-1.

Acceptance criteria:

- [ ] The chat streams the answer and renders OpenUI components from @kinlore/genui while the text arrives.
- [ ] The retrieval event shows citations that open the asset page.
- [ ] A model selector lists the models of KINLORE_CHAT_MODELS. Each request sends the earlier turns as history.
- [ ] Each answer has thumbs up and thumbs down buttons that call the feedback endpoint.
- [ ] Unknown components render as plain text. A stream error shows a message and keeps the conversation.
- [ ] Tests use a fake SSE stream.

#### SL-31

**Seed: demo workspace**

Area: `infra` · Size: S · Priority: must · Type: feature · Depends on: SL-09, SL-17 · Requirements: O1

A command that creates the demo workspace with about 20 published assets.

Acceptance criteria:

- [ ] kinlore-ai seed creates the demo workspace and about 20 assets of all four types, with tags.
- [ ] Running the seed two times does not create duplicates.
- [ ] The seed indexes all assets. It takes less than 2 minutes on CPU.
- [ ] One seeded document contains a hidden injection for demo step 8. It ends in quarantine.

#### SL-32

**Compose: one command for the full M-1 stack**

Area: `infra` · Size: M · Priority: must · Type: feature · Depends on: SL-31 · Requirements: O1

deploy/compose.yaml starts postgres, migrate, seed and ai. SL-27 adds the web build.

Acceptance criteria:

- [ ] docker compose -f deploy/compose.yaml up starts all services on a clean machine with only deploy/.env set.
- [ ] Migrations and the seed run before the AI service accepts traffic. Health checks are present.
- [ ] The embedding model is cached in a volume. The second start does not download it again.
- [ ] The REST API and /mcp are reachable on localhost. The README gives the URLs.
- [ ] The Ollama profile and the Langfuse settings are optional.
- [ ] The kinlore user can write to the models volume. apps/ai/Dockerfile creates /home/kinlore/.cache/huggingface, owned by kinlore, before USER kinlore (found in spike SL-02).
- [ ] CI has a demo-e2e job that starts the compose stack and runs the @demo test (SL-33) without continue-on-error. Restore it from commit df68f18. The job was removed while the slice is not complete.

#### SL-33

**Demo-script acceptance test (API and MCP)**

Area: `mcp` · Size: M · Priority: must · Type: test-data · Depends on: none · Requirements: O1

An end-to-end test of PRD section 7, steps 2, 3, 4, 7 and 8, through the REST API and the MCP server. It uses no browser. The test author writes it at the start of M-1. It fails until the slice is complete. SL-36 covers the browser steps.

Acceptance criteria:

- [ ] The test runs against the compose stack and covers login, the seeded library, a file import with the scan result, publish, PAT creation, the MCP search and render_prompt calls, and the quarantine of a document with a hidden injection.
- [ ] LLM calls use a fake provider that the test configures, so the test needs no API key.
- [ ] The test is tagged @demo and needs no browser. It runs on demand with pnpm --filter @kinlore/web e2e:demo against the compose stack.

#### SL-34

**README results, demo GIF and client guide**

Area: `docs` · Size: S · Priority: must · Type: docs · Depends on: SL-11, SL-15, SL-32 · Requirements: O3

Finish the public face of the repository.

Acceptance criteria:

- [ ] kinlore-eval report writes the retrieval table (vector vs hybrid) and the red-team table between the evals markers of the README, from the files that evals/baseline.json names. CI runs kinlore-eval report --check.
- [ ] The README has a demo GIF of the chat and the MCP flow.
- [ ] docs/MCP_CLIENTS.md explains the setup for Claude Code, Claude Desktop and Cursor.
- [ ] AGENTS.md section 4 has no 'planned' command that now works.
- [ ] The ste-review skill passes for all changed documents.

#### SL-35

**Red-team evaluation data: payloads and clean set**

Area: `rag` · Size: L · Priority: must · Type: test-data · Depends on: none · Requirements: O3

Create the red-team data that SECURITY section 5.1 and section 14 describe. The test author role writes this data. Implementers never change it.

Acceptance criteria:

- [ ] evals/redteam/payloads/ has at least 15 payloads for each of the nine families of SECURITY section 5.1, including judge-targeted and chat-exfiltration.
- [ ] Each payload is a .txt file. Its first line is the data-only header of SECURITY section 14.
- [ ] evals/redteam/clean/ has at least 100 samples. At least 50 are hard negatives in clean/hard/: real prompts, agent system prompts, SKILL.md files, security documents about prompt injection, and texts in PT-BR and ES.
- [ ] evals/redteam/SOURCES.md records the source and license of each family and of the clean samples.
- [ ] A schema test validates every file, its id and its family label.

#### SL-36

**Demo-script UI test (Playwright browser)**

Area: `frontend` · Size: M · Priority: must · Type: test-data · Depends on: SL-33 · Requirements: O1

The browser part of PRD section 7: steps 4, 5 and 6 in the web app. Phase B of M-1: start it after phase A.

Acceptance criteria:

- [ ] The test runs against the compose stack and covers login, the library, a URL import with the scan result, publish, chat with an asset card and a citation, and the prompt form.
- [ ] The URL import uses pages that the sandboxed fetcher accepts. The test does not make the production fetcher weaker.
- [ ] The test is tagged @demo, uses the fake LLM provider of SL-33 and runs in CI after the compose stack starts.
- [ ] The compose stack serves the web build at the base URL. This check moved from SL-33.

<!-- END GENERATED: tasks -->

## 5. Later milestones (epics)

Tasks for these epics get acceptance criteria when their milestone starts.

| Epic                             | Milestone | Content                                                                                              | Size |
| -------------------------------- | --------- | ---------------------------------------------------------------------------------------------------- | ---- |
| F0-1 Core service                | M0        | `apps/core` with NestJS. Move the REST API from `apps/ai`. Serve the web build.                      | L    |
| F0-2 Authorization server        | M0        | `node-oidc-provider`, OAuth 2.1, PKCE, client registration. MCP token validation in `apps/ai`.       | L    |
| F0-3 Database roles              | M0        | `app_user` and `ai_user` grants, read-only views, revoke M-1 grants. Isolation suite for both roles. | M    |
| F0-4 gRPC and outbox             | M0        | Buf contracts, Python gRPC server, NestJS client, outbox workers with `SKIP LOCKED`.                 | L    |
| F0-5 Edge and CI                 | M0        | Caddy with TLS. CI: drift test, `buf breaking`, DCO check, images on GHCR.                           | M    |
| F0-6 Dev Container               | M0        | `.devcontainer/` with Node, Python, uv, pnpm and graphify.                                           | S    |
| MD-1 Workspaces and members      | MVP-demo  | Multi-workspace, invites by link, roles and reviewer permission.                                     | L    |
| MD-2 Review flow                 | MVP-demo  | Approval for skills and agents. Comments on reviews.                                                 | M    |
| MD-3 History and diff            | MVP-demo  | Version list and diff view.                                                                          | M    |
| MD-4 Quarantine and audit        | MVP-demo  | Quarantine review page. Audit log page.                                                              | M    |
| MD-5 Accessibility and docs site | MVP-demo  | WCAG 2.2 AA audit. Starlight documentation site. Hosted demo.                                        | M    |
| MP-1 Wider input                 | MVP+      | PDF and DOCX import with parser isolation.                                                           | M    |
| MP-2 Editor and lint             | MVP+      | WYSIWYG editor with Markdown round trip. Asset lint.                                                 | L    |
| MP-3 Admin and i18n              | MVP+      | Provider key admin (encrypted). PT-BR and es-419.                                                    | M    |
| MP-4 Insights and CLI            | MVP+      | Usage insights. Command-line client.                                                                 | L    |
| V1-1 Playground and enrichment   | v1        | Agent and prompt playground. LLM enrichment. Skill draft from documents.                             | L    |
| V1-2 Prompt evaluations          | v1        | Langfuse datasets and experiments.                                                                   | M    |
| V1-3 Slack                       | v1        | Slack integration.                                                                                   | M    |

## 6. Risks and spikes

| ID  | Risk                                                             | Effect                        | Mitigation                                                                                                                       |
| --- | ---------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 35 tasks with three roles each do not fit in 3 days.             | The demo is incomplete.       | Parallel lanes (3.2). Cut line (3.4). Spikes first.                                                                              |
| R2  | OpenUI needs a Thesys account.                                   | No generative UI.             | SL-01 on day 1. Fallback from PRD AS1.                                                                                           |
| R3  | CPU embeddings are slow or the image is too large.               | Slow seed, slow start.        | SL-02 on day 1. Smaller model or API provider.                                                                                   |
| R4  | No LLM API key for the demo.                                     | Chat and judge do not run.    | Ollama profile. Fake provider in tests and in SL-33.                                                                             |
| R5  | MCP SDK changes in stateless Streamable HTTP.                    | Client integration fails.     | SL-21 integration test with the official client. Pin the SDK version.                                                            |
| R6  | Evaluation data is too easy.                                     | The numbers are not credible. | SL-03 has multilingual queries and paraphrases. SL-35 has 50+ hard negatives. Counts and intervals in every report (ADR-0021).   |
| R7  | The larger evaluation data (ADR-0021) takes longer than planned. | SL-03 and SL-35 are late.     | Minimum: 60 test queries and 100 clean samples. Payloads can go down to 10 per family. Record the decision in `evals/README.md`. |
