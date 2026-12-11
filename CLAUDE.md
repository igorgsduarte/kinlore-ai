# CLAUDE.md

@AGENTS.md

## Claude Code specifics

The rules in `AGENTS.md` apply. This section adds rules for Claude Code only.

### Skills

- **graphify** (`.claude/skills/graphify/SKILL.md`): builds and queries the knowledge graph of the repository.
- When the user types `/graphify`, use the graphify skill before you do other work.
- **kinlore-migration**: every schema change (Prisma, pgvector, HNSW, `tsvector`, RLS).
- **kinlore-eval**: retrieval and red-team evaluation for changes to search, chunking, embeddings or injection defense.
- **kinlore-genui-component**: every OpenUI component or chat action.
- **ste-review**: every English documentation change.
- **frontend-design** (from `anthropics/skills`, Apache-2.0): visual direction for new UI.

Some skills refer to commands and files that do not exist yet (for example `kinlore-eval`, `safeHref`, `evals/baseline.json`).
They are the target design. Create them when you build the related feature. Then update the skill if the real name is different.
- After the first scaffold with code, run `/graphify .` one time. After that, `graphify update .` and the git hooks keep the graph current.

### Hooks

- `.claude/settings.json` runs `graphify hook-guard` before Bash, Grep, Read and Glob, and after a context compact.
- The hooks need the `graphify` command on `PATH`. Install it with `uv tool install graphifyy`.
- Do not remove or bypass these hooks.

### Task roles (subagents)

`AGENTS.md` requires three roles for each task. In Claude Code, each role is a subagent in `.claude/agents/`.

| Step | Subagent              | Can edit files  |
| ---- | --------------------- | --------------- |
| 1    | `test-author`         | Yes, tests only |
| 2    | `implementer`         | Yes, no tests   |
| 3    | `acceptance-reviewer` | No              |

- Start a new subagent for each role. Never use `fork` for a role. A fork copies the context of the session.
- Give each subagent only the task description, the acceptance criteria and the commit hashes.
- Do not write the tests or the code in the main session. The main session coordinates the roles.
- Give the reviewer verdict to the user without changes.

### Subagents

- Put the graphify rule from the section below in every subagent prompt that explores code.
- Give each subagent the milestone scope from `AGENTS.md` section 2.

### Nested instructions

Each app has its own `CLAUDE.md`. It imports the `AGENTS.md` of that app.
Claude Code loads it when you work on files in that folder.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
