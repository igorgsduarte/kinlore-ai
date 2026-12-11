# Product requirements

Status: accepted. Writing standard: ASD-STE100, about 80%.

## 1. Problem

Teams that use AI tools create many useful assets: prompts, skills, agent definitions and reference documents.
These assets live in chat histories, personal folders and wiki pages. People cannot find them. LLM clients cannot use them.
Each person solves the same problem again, and the quality of AI work is different across the team.

## 2. Product

Kinlore is an open-source, self-hosted registry for team AI assets.

- A team stores prompts, skills, agents and documents in one workspace.
- Hybrid RAG search finds the correct asset or document part.
- LLM clients use the assets through an MCP server.
- A chat in the web app answers questions with workspace content and shows rich answers with generative UI.
- Imported content goes through a prompt-injection defense before anyone can use it.

## 3. Goals

| Goal                                                        | Measure                                               |
| ----------------------------------------------------------- | ----------------------------------------------------- |
| Show production-level AI engineering in a public repository | Published evaluation numbers, architecture docs, demo |
| Make team assets usable by LLM clients                      | Weekly MCP retrievals (north-star metric)             |
| Find the correct content                                    | Recall@5 ≥ 0.85, MRR ≥ 0.70                           |
| Keep content safe to use                                    | Injection detection ≥ 90%, false positives ≤ 5%       |
| Start fast                                                  | Time to first value < 15 minutes                      |

Kinlore is a reference implementation of a production-grade AI asset registry. Open-source adoption is a secondary goal.

## 4. Non-goals

- Kinlore does not run agents or skill scripts. The client runs them.
- Kinlore is not a general wiki or a document editor for long documents.
- Kinlore does not replace Langfuse. Langfuse holds only internal Kinlore prompts and traces.
- No SaaS offer, no billing.
- No real-time collaborative editing.

## 5. Users

| Persona                                                  | Need                                                                               |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Builder** (engineer who uses Claude Code, Cursor)      | Get team prompts and skills inside the LLM client. Save a good prompt in one step. |
| **Curator** (tech lead, team lead)                       | Review and publish assets. Keep quality high. Stop unsafe content.                 |
| **Consumer** (any team member: product, design, support) | Find the correct prompt or document. Ask questions in the chat.                    |
| **Operator** (person who hosts Kinlore)                  | Install with Docker. Configure providers. Keep data private.                       |

## 6. Requirements

Priority: **P0** = M-1 slice, **P1** = MVP-demo, **P2** = MVP+, **P3** = v1.

### 6.1 Assets

| ID  | Requirement                                                                              | Priority |
| --- | ---------------------------------------------------------------------------------------- | -------- |
| A1  | Create and edit prompts, skills, agents and documents as Markdown with YAML frontmatter. | P0       |
| A2  | Publish a draft as an immutable integer version.                                         | P0       |
| A3  | Declare prompt variables with `{{name}}`. Render a prompt with values.                   | P0       |
| A4  | Import a `SKILL.md` bundle (zip or folder) as a skill.                                   | P0       |
| A5  | Import a URL as a document draft.                                                        | P0       |
| A6  | Upload Markdown and text files.                                                          | P0       |
| A7  | Tag assets. Filter by type and tag.                                                      | P0       |
| A8  | Show version history and a diff between versions.                                        | P1       |
| A9  | Review flow: skills and agents need reviewer approval.                                   | P1       |
| A10 | Upload PDF and DOCX.                                                                     | P2       |
| A11 | WYSIWYG editor with Markdown round trip.                                                 | P2       |
| A12 | Lint assets (missing description, unused variables, very long prompts).                  | P2       |
| A13 | Generate a skill draft from documents.                                                   | P3       |

### 6.2 Search and chat

| ID  | Requirement                                                                   | Priority |
| --- | ----------------------------------------------------------------------------- | -------- |
| S1  | Hybrid search with filters.                                                   | P0       |
| S2  | Chat over the workspace with citations.                                       | P0       |
| S3  | Chat answers with generative UI (asset cards, prompt form, comparison table). | P0       |
| S4  | 👍/👎 feedback on chat answers.                                               | P0       |
| S5  | Select the LLM model for the chat.                                            | P0       |
| S6  | Prompt playground: run a prompt against several models.                       | P3       |

### 6.3 MCP

| ID  | Requirement                                                                                            | Priority |
| --- | ------------------------------------------------------------------------------------------------------ | -------- |
| M1  | MCP tools: `search`, `get_asset`, `get_skill_file`, `render_prompt`, `save_draft`, `import_url_draft`. | P0       |
| M2  | Published prompts as MCP prompts.                                                                      | P0       |
| M3  | Assets as MCP resources.                                                                               | P0       |
| M4  | PAT authentication.                                                                                    | P0       |
| M5  | OAuth 2.1 authentication.                                                                              | P1       |

### 6.4 Security

| ID  | Requirement                                                    | Priority |
| --- | -------------------------------------------------------------- | -------- |
| X1  | Sandboxed URL fetch.                                           | P0       |
| X2  | Normalize and scan content. Quarantine flagged content.        | P0       |
| X3  | Trust labels in MCP output.                                    | P0       |
| X4  | OpenUI component and action allow-list.                        | P0       |
| X5  | Multi-workspace with RLS isolation.                            | P1       |
| X6  | Roles: owner, admin, editor, viewer, plus reviewer permission. | P1       |
| X7  | Audit log.                                                     | P1       |
| X8  | Quarantine review page.                                        | P1       |

### 6.5 Operations and quality

| ID  | Requirement                                                                          | Priority |
| --- | ------------------------------------------------------------------------------------ | -------- |
| O1  | One `docker compose up` starts the stack with a demo workspace.                      | P0       |
| O2  | Langfuse traces for chat, judge and MCP calls.                                       | P0       |
| O3  | Retrieval and red-team evaluations with a published result table.                    | P0       |
| O4  | Choose LLM providers: xAI, Gemini, OpenAI, Anthropic, Ollama. Instance key from env. | P0       |
| O5  | Workspace admin page for provider keys (encrypted).                                  | P2       |
| O6  | UI in English, Brazilian Portuguese and Latin American Spanish.                      | P2       |
| O7  | WCAG 2.2 AA.                                                                         | P1       |
| O8  | Usage insights: most used assets, failed searches.                                   | P2       |
| O9  | Prompt evaluations with Langfuse datasets.                                           | P3       |
| O10 | Command-line client.                                                                 | P2       |
| O11 | Slack integration.                                                                   | P3       |

## 7. M-1 demo script

The M-1 slice is complete when this script works on a clean machine:

1. Run `docker compose -f deploy/compose.yaml up`.
2. Log in with the admin account.
3. Open the seeded demo workspace. It has about 20 assets.
4. Import a URL. See the draft and the scan result. Publish it.
5. Ask the chat a question. See an answer with asset cards and citations.
6. Fill the variables of a prompt in a chat form. Copy the result.
7. Create a PAT. Connect Claude Code to `/mcp`. Run `search` and `render_prompt`.
8. Import a page with a hidden injection. See it in quarantine.
9. Open Langfuse. See the traces and the feedback score.
10. Read the evaluation table in the README.

## 8. Assumptions

| ID  | Assumption                                                                  | Check                                                                                   |
| --- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| AS1 | OpenUI works without a Thesys account (self-generated system prompt).       | Day-1 spike, 2 hours. Fallback: Markdown answers plus a small set of custom components. |
| AS2 | `multilingual-e5-base` reaches the retrieval targets on the evaluation set. | First retrieval evaluation                                                              |
| AS3 | Langfuse Cloud free tier is enough for the demo.                            | Usage during M-1                                                                        |
| AS4 | CPU-only embeddings are fast enough for the demo corpus.                    | Seed time < 2 minutes                                                                   |
