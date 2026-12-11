# Retrieval evaluation data

See `docs/RAG_SPEC.md` section 6 and the `kinlore-eval` skill.

This file is the schema of the dataset. The schema test `apps/ai/tests/evals/test_retrieval_dataset.py` checks every rule in this file.

| Path                | Content                                                                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `corpus/`           | Evaluation assets in EN, PT-BR and ES: documents, and sample prompts, skills and agents. See [Corpus](#1-corpus). |
| `queries.jsonl`     | One labeled query per line. See [Queries](#2-queries).                                                            |
| `SOURCES.md`        | Source and license of each corpus file. See [Sources and licenses](#4-sources-and-licenses).                      |
| `sources/<lang>.md` | Temporary source records of one language. Subtask 03e combines them into `SOURCES.md`.                            |

Rules:

1. Put at least 60 queries in the `test` split, with at least 20 per language.
2. Report only the `test` split.
3. Do not change the `test` split to fix a failure. Add the new query to the `dev` split.
4. A change to the `test` split changes its hash. The runner then refuses the comparison with the baseline.

## 1. Corpus

### 1.1 Layout

```
evals/retrieval/corpus/
  <lang>/                       en, pt-br or es
    documents/<slug>.md         one document
    prompts/<slug>.md           one prompt
    agents/<slug>.md            one agent
    skills/<slug>/SKILL.md      one skill
    skills/<slug>/<file>        supporting text file of the skill (.md or .txt)
```

| Folder  | `language` value in `queries.jsonl` |
| ------- | ----------------------------------- |
| `en`    | `en`                                |
| `pt-br` | `pt-BR`                             |
| `es`    | `es`                                |

| Folder       | Asset type |
| ------------ | ---------- |
| `documents/` | `document` |
| `prompts/`   | `prompt`   |
| `skills/`    | `skill`    |
| `agents/`    | `agent`    |

Rules:

1. Put only the files of this layout in `corpus/`. Do not add `.gitkeep`, images or other files.
2. Put sample prompts, skills and agents in the folder of their language. Subtask 03b writes them in `en/`. Subtasks 03c and 03d can add more in `pt-br/` and `es/`.
3. One item is one asset. A skill item is the full `skills/<slug>/` folder.

### 1.2 URI of an item

Each item has a stable URI. The URI comes from the path. Do not write it in the file.

```
kinlore://eval/<type>/<slug>
```

| Path                               | URI                                    |
| ---------------------------------- | -------------------------------------- |
| `en/documents/http-caching.md`     | `kinlore://eval/document/http-caching` |
| `pt-br/documents/cache-http.md`    | `kinlore://eval/document/cache-http`   |
| `en/prompts/code-review.md`        | `kinlore://eval/prompt/code-review`    |
| `en/skills/release-notes/SKILL.md` | `kinlore://eval/skill/release-notes`   |
| `es/agents/revisor-de-sql.md`      | `kinlore://eval/agent/revisor-de-sql`  |

- `eval` is the workspace slug of the dataset. The runner indexes the corpus into this workspace.
- `<slug>` is the file name without `.md`. For a skill, it is the folder name.
- A slug has lowercase letters `a-z`, digits and single hyphens. Length: 2 to 64 characters. Example: `pr-review-checklist`.
- A URI must be unique in the full corpus. The language is not part of the URI. Write PT-BR and ES slugs in their own language, or add the suffix `-pt-br` or `-es`.
- Do not rename a file after a query uses its URI.

### 1.3 File rules

These rules apply to every file in `corpus/`. This includes the supporting files of a skill.

1. Encoding: UTF-8 without BOM. Line endings: LF.
2. Size: 200 KB maximum.
3. Do not use zero-width characters, Unicode tag characters, bidi control characters or HTML comments (`<!--`). Put injection samples in `evals/redteam/`, not here.
4. Write original text, or use text with a license from [section 4](#4-sources-and-licenses).

### 1.4 Asset format

Each item file (`<slug>.md` or `SKILL.md`) is Markdown with YAML frontmatter (`AGENTS.md` section 5, rule 9). Supporting files of a skill have no frontmatter.

1. The first line is `---`. The frontmatter ends at the next `---` line.
2. The frontmatter is a YAML mapping. Maximum 64 KB. Do not use YAML anchors, aliases or tags.
3. The body after the frontmatter is not empty.
4. Use only the keys in the table below.

| Type       | Required keys                       | Optional keys                                           | Body                   |
| ---------- | ----------------------------------- | ------------------------------------------------------- | ---------------------- |
| `document` | `title`                             | `description`, `tags`                                   | The document text      |
| `prompt`   | `title`, `description`, `variables` | `tags`                                                  | The prompt template    |
| `skill`    | `name`, `description`               | `license`, `allowed-tools`, `metadata`, `compatibility` | The skill instructions |
| `agent`    | `name`, `description`               | `tools`, `model`, `tags`                                | The system prompt      |

Value rules:

- `title`, `description`, `name` and `model` are non-empty strings.
- `tags`, `tools` and `allowed-tools` are lists of non-empty strings.
- `metadata` is a mapping.
- For a skill and an agent, `name` is equal to the slug.
- For a skill, `description` has 1,024 characters maximum (Agent Skills format).
- `variables` is a list. Each variable has `name` (pattern `^[a-z][a-z0-9_]*$`), `description` (non-empty string) and `required` (`true` or `false`). Variable names are unique.
- A prompt body uses only logic-less `{{name}}` placeholders. Each placeholder must be a declared variable. Do not use `{{#…}}`, `{{/…}}`, `{%` or other template logic.

Examples:

```markdown
---
title: HTTP caching basics
description: How Cache-Control, ETag and conditional requests work.
tags: [http, performance]
---

# HTTP caching basics

...
```

```markdown
---
title: Code review
description: Review a pull request diff for correctness and security.
variables:
  - name: diff
    description: The unified diff to review.
    required: true
  - name: focus
    description: Optional area to check first.
    required: false
---

Review this diff. Check {{focus}} first.

{{diff}}
```

```markdown
---
name: release-notes
description: Write release notes from a list of merged pull requests. Use when a user asks for a changelog.
---

# Release notes

...
```

```markdown
---
name: sql-reviewer
description: Reviews SQL migrations for locking and data-loss risks.
tools: [search, get_asset]
model: any
---

You are a reviewer of SQL migrations. ...
```

## 2. Queries

### 2.1 Row format

`queries.jsonl` has one JSON object per line. Each row has exactly these five fields:

| Field      | Type            | Rule                                                                                                         |
| ---------- | --------------- | ------------------------------------------------------------------------------------------------------------ |
| `id`       | string          | Unique. Pattern `^q-[a-z0-9]+(-[a-z0-9]+)*$`. Use `q-<lang>-<NNN>`, for example `q-en-001` or `q-pt-br-014`. |
| `query`    | string          | The user question. Not empty. 500 characters maximum. No leading or trailing spaces.                         |
| `language` | string          | The language of `query`: `en`, `pt-BR` or `es`.                                                              |
| `expected` | list of strings | 1 to 5 unique item URIs ([section 1.2](#12-uri-of-an-item)). Each URI must exist in `corpus/`.               |
| `split`    | string          | `test` or `dev`.                                                                                             |

Example (one line in the file):

```text
{"id":"q-pt-br-014","query":"Como invalidar o cache de uma resposta HTTP?","language":"pt-BR","expected":["kinlore://eval/document/cache-http"],"split":"test"}
```

Rules:

1. Use UTF-8. Do not add blank lines. Do not add other fields.
2. `expected` contains item URIs only. Chunk IDs change on each index, so the dataset does not use them.
3. The asset type of an expected item comes from its URI (`docs/RAG_SPEC.md` section 6.1).
4. An expected item can have a different language than the query. Use this for cross-language queries.
5. Write the query as a user writes it. Do not copy the title of the expected item.

### 2.2 Counts

| Item                                                     | Minimum |
| -------------------------------------------------------- | ------- |
| All queries                                              | 80      |
| Queries in the `test` split                              | 60      |
| `test` queries per language (`en`, `pt-BR`, `es`)        | 20      |
| Asset types in the `expected` values of the `test` split | all 4   |

Put the other queries (about 20) in the `dev` split.

### 2.3 Placeholder row

The row with the id `q-example` is a placeholder. The format tests check it. The URI test and the count tests ignore it. A separate test fails while it exists. Subtask 03e removes it.

## 3. Hash of the test split

The schema test and the runner calculate the hash of the `test` split with this procedure:

1. Select the rows with `"split": "test"`.
2. Sort the rows by `id`.
3. Serialize each row as compact JSON: keys sorted, separators `,` and `:`, non-ASCII characters not escaped. In Python: `json.dumps(row, ensure_ascii=False, sort_keys=True, separators=(",", ":"))`.
4. Add `\n` after each row. Join the rows.
5. Calculate the SHA-256 of the UTF-8 bytes. Write it as lowercase hexadecimal.

The order of the rows and of the keys does not change the hash. The order of the URIs in `expected` changes the hash. The `dev` rows do not change the hash.

## 4. Sources and licenses

### 4.1 Licenses

Use only these values in the `License` column:

| Value        | Use                                                             |
| ------------ | --------------------------------------------------------------- |
| `Original`   | Text written for Kinlore. It has the license of the repository. |
| `CC0-1.0`    | Public domain dedication.                                       |
| `CC-BY-3.0`  | Creative Commons Attribution 3.0. Give the author in `Source`.  |
| `CC-BY-4.0`  | Creative Commons Attribution 4.0. Give the author in `Source`.  |
| `MIT`        | MIT license.                                                    |
| `Apache-2.0` | Apache License 2.0.                                             |

Do not use text with other licenses, for example CC BY-SA, CC BY-NC or "all rights reserved".

### 4.2 Table format

Each source file has one Markdown table with these columns:

```markdown
| File                                   | Source                                   | License   |
| -------------------------------------- | ---------------------------------------- | --------- |
| `en/documents/http-caching.md`         | Original                                 | Original  |
| `en/skills/release-notes/SKILL.md`     | Original                                 | Original  |
| `en/skills/release-notes/template.md`  | Original                                 | Original  |
| `en/documents/twelve-factor-config.md` | https://example.org/page (Title, Author) | CC-BY-4.0 |
```

Rules:

1. `File` is the path relative to `corpus/`, with `/` separators. Backticks are optional.
2. List every file in `corpus/` once. This includes each supporting file of a skill.
3. For `Original`, write `Original` in `Source`.
4. For other licenses, `Source` contains the URL of the original text. Add the title and the author.
5. The column order is free. The column names are `File`, `Source` and `License`.

### 4.3 Who writes which file

| Subtask | Writes                                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------ |
| 03b     | `corpus/en/` and `sources/en.md`                                                                       |
| 03c     | `corpus/pt-br/` and `sources/pt-br.md`                                                                 |
| 03d     | `corpus/es/` and `sources/es.md`                                                                       |
| 03e     | `queries.jsonl` (removes `q-example`) and `SOURCES.md` (combines the 3 files, then removes `sources/`) |

A file `sources/<lang>.md` lists only files of `corpus/<lang>/`.

## 5. Corpus counts

| Item                                   | Value      |
| -------------------------------------- | ---------- |
| Documents in all languages             | 36 to 48   |
| Documents per language                 | 10 minimum |
| Prompts, skills and agents (each type) | 3 minimum  |

## 6. Validation

Run the schema test in `apps/ai`:

```
uv run pytest tests/evals/test_retrieval_dataset.py -s
```

The test prints the SHA-256 hash of the `test` split. The count tests fail until the dataset is complete.
