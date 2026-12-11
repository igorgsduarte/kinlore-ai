# RAG specification

Status: accepted. Writing standard: ASD-STE100, about 80%.

This document specifies ingestion, chunking, embedding, retrieval and evaluation.
The code is in `apps/ai/src/kinlore_ai/ingestion/` and `apps/ai/src/kinlore_ai/retrieval/`.

## 1. Scope

| Item                | M-1 slice                                                       | Target                                          |
| ------------------- | --------------------------------------------------------------- | ----------------------------------------------- |
| Sources             | Markdown, plain text, URL import (HTML to Markdown), `SKILL.md` | Add PDF and DOCX (MVP+)                         |
| Indexed asset types | `document`, `prompt`, `skill`, `agent`                          | Same                                            |
| Search              | Hybrid: vector + full-text + RRF                                | Add optional reranker if evaluations justify it |
| Enrichment          | None                                                            | LLM summary and tags (v1)                       |

## 2. Ingestion pipeline

Ingestion is plain Python code. It does not use LangGraph (`AGENTS.md` section 5, rule 8).

```mermaid
flowchart LR
  src[Source] --> fetch[fetch<br/>sandboxed, URLs only] --> parse[parse<br/>to Markdown] --> norm[normalize] --> scan[scan] --> chunk[chunk] --> embed[embed] --> store[(rag.chunks)]
  scan -- flagged --> q[(quarantine)]
```

| Step        | Input            | Output               | Rules                                                                                                                 |
| ----------- | ---------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `fetch`     | URL              | bytes + content type | See `SECURITY.md` section 4. Only for URL imports.                                                                    |
| `parse`     | bytes            | Markdown text        | HTML: remove `script`, `style`, `nav`, `footer`, hidden elements, then convert to Markdown.                           |
| `normalize` | Markdown         | clean Markdown       | NFC Unicode. Remove zero-width characters, Unicode tag characters, bidi controls, HTML comments. Collapse whitespace. |
| `scan`      | clean Markdown   | scan result          | Heuristics first. LLM judge for suspicious content. See `SECURITY.md` section 5.                                      |
| `chunk`     | clean Markdown   | chunks               | See section 3.                                                                                                        |
| `embed`     | chunk texts      | vectors              | See section 4. Batch size from settings.                                                                              |
| `store`     | chunks + vectors | rows                 | One transaction per asset version. Replace the chunks of the previous version.                                        |

The pipeline is idempotent. It uses `content_hash` (SHA-256 of the normalized text) to skip unchanged chunks.

## 3. Chunking

### 3.1 Algorithm

1. Parse the Markdown into sections. A section starts at a heading (`#` to `###`). Deeper headings stay inside their parent section.
2. If a section has 600 tokens or less, it is one chunk.
3. If a section has more than 600 tokens, split it at paragraph boundaries. Target 400 to 600 tokens per chunk.
4. Never split a fenced code block or a table, unless the block alone exceeds 1,200 tokens. Then split it at line boundaries.
5. Add an overlap of about 15% between consecutive chunks **of the same section**. Do not overlap across sections.
6. Merge a final piece shorter than 100 tokens into the previous chunk of the same section.

Read all limits from settings (`KINLORE_CHUNK_TARGET_MIN`, `KINLORE_CHUNK_TARGET_MAX`, `KINLORE_CHUNK_OVERLAP_RATIO`). The evaluation tunes them.

### 3.2 Contextual header

The embedding input is the chunk text with a header:

```
Title: <asset title>
Section: <heading path, joined with " > ">
Type: <asset type>

<chunk text>
```

The stored `content` column contains the chunk text without the header. The full-text column uses the header and the text.

### 3.3 Special asset types

| Asset type | Rule                                                                                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prompt`   | One chunk for the description and the variables. Chunk the template body with the normal algorithm.                                                                                                                 |
| `skill`    | Chunk `SKILL.md` with the normal algorithm. Add one chunk for the frontmatter `name` and `description`. Index supporting text files as separate chunks with their path in `heading_path`. Never index binary files. |
| `agent`    | One chunk for the frontmatter (name, description, tools). Chunk the system prompt with the normal algorithm.                                                                                                        |

### 3.4 Chunk metadata

Each chunk row has these columns. `DATA_MODEL.md` gives the types.

`workspace_id`, `asset_id`, `asset_version`, `asset_type`, `source_type`, `source_uri`, `title`, `heading_path`, `chunk_index`, `char_start`, `char_end`, `token_count`, `language`, `content_hash`, `embedding_model`, `trust_status`, `created_at`.

## 4. Embeddings

| Item                   | Value                                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Interface              | `EmbeddingProvider` in `providers/embeddings.py`                                                                     |
| Default implementation | Local `sentence-transformers` model, CPU                                                                             |
| Default model          | `intfloat/multilingual-e5-base` (768 dimensions). Assumption: the retrieval evaluation confirms this choice in M-1.  |
| Alternatives           | `BAAI/bge-m3` (1024), OpenAI `text-embedding-3-small` (1536), Ollama models                                          |
| Normalization          | L2-normalize all vectors. Use cosine distance.                                                                       |
| Model prefixes         | Apply the prefixes that the model needs (for e5: `query: ` and `passage: `). The provider does this, not the caller. |

Rules:

1. Store `embedding_model` on each chunk row.
2. Never compare vectors from different models. Every search filters on the active `embedding_model`.
3. A model change needs a re-embed job and a new migration if the dimension changes.

## 5. Retrieval

### 5.1 Hybrid search

```mermaid
flowchart LR
  q[query] --> v[vector search<br/>HNSW, top 50]
  q --> f[full-text search<br/>GIN, top 50]
  v --> rrf[RRF fusion<br/>k = 60]
  f --> rrf
  rrf --> rr{reranker<br/>enabled?}
  rr -- yes --> rerank[rerank top 30] --> exp
  rr -- no --> exp[neighbor expansion] --> out[top K results]
```

1. Run both searches in one SQL statement with two CTEs.
2. Both searches apply the same filters (section 5.2).
3. Reciprocal Rank Fusion: `score = Σ 1 / (k + rank)`, with `k = 60`.
4. Group results by asset. Return at most 3 chunks per asset by default.
5. Neighbor expansion: for each result chunk, add the previous and next chunk of the same section when the caller asks for context (`expand=true`).

### 5.2 Mandatory filters

Every retrieval query has these filters:

| Filter            | Value                                             |
| ----------------- | ------------------------------------------------- |
| `workspace_id`    | The workspace of the caller. RLS enforces it too. |
| `embedding_model` | The active model                                  |
| `trust_status`    | Not `quarantined`                                 |
| Asset state       | Only the current published version                |

Optional filters: `asset_type`, `tags`, `language`, `updated_after`.

### 5.3 Full-text search

- Column: `search_tsv`, generated, `to_tsvector('simple', unaccent_immutable(header + content))`.
- Query: `websearch_to_tsquery('simple', unaccent_immutable(:query))`.
- Rank: `ts_rank_cd`.
- Reason for `simple`: content is multilingual. A language-specific stemmer harms other languages.

### 5.4 Reranker

The reranker is off by default. The evaluation compares `vector`, `hybrid` and `hybrid_rerank`.
Enable it only if `hybrid_rerank` improves Recall@5 or MRR by at least 0.03 and p95 latency stays under 500 ms.
Default candidate: `BAAI/bge-reranker-v2-m3` (local).

## 6. Evaluation

ADR-0021 records the evaluation method. The `kinlore-eval` skill gives the procedure.

### 6.1 Dataset

| Item    | Value                                                                                                                                                                |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Corpus  | `evals/retrieval/corpus/`: about 40 public documents in EN, PT-BR and ES, plus sample prompts, skills and agents                                                     |
| Queries | `evals/retrieval/queries.jsonl`: at least 80 labeled queries. At least 60 in the `test` split. At least 20 `test` queries per language.                              |
| Fields  | `id`, `query`, `language`, `expected` (asset URIs or chunk IDs), `split` (`test` or `dev`). The asset type comes from the expected URI.                              |
| Freeze  | The result file records the SHA-256 hash of the `test` split. When the hash changes, the runner does not compare with the baseline. A new baseline needs a decision. |

With 60 `test` queries, one query changes Recall@5 by about 0.017.

### 6.2 Metrics and variants

| Item        | Value                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------- |
| Metrics     | Recall@1, @3, @5 and @10, MRR@10, p50 and p95 latency                                         |
| Breakdowns  | Total, per language (`en`, `pt-BR`, `es`) and per asset type                                  |
| Uncertainty | Counts next to each rate, for example "52/60". A 95% bootstrap interval for Recall@5 and MRR. |
| Variants    | `vector`, `hybrid`, `hybrid_rerank`                                                           |
| Targets     | Recall@5 ≥ 0.85, MRR ≥ 0.70, p95 < 500 ms (load run, section 6.5)                             |

Report only the `test` split.

### 6.3 Result files

Each run writes one JSON file: `evals/results/<suite>/<YYYYMMDD>-<git-sha>.json`. `<suite>` is `retrieval` or `redteam`.

| Part             | Content                                                                                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schema_version` | Version of the result format                                                                                                                                                  |
| `metadata`       | Git SHA, date, hash of the corpus, hash of the `test` split, embedding model, all `KINLORE_SEARCH_*`, `KINLORE_CHUNK_*` and `KINLORE_EMBEDDING_*` values, hardware (CPU, RAM) |
| `metrics`        | All metrics of section 6.2, per variant and per breakdown                                                                                                                     |
| `items`          | One row per query and variant: expected IDs, retrieved IDs with rank and score, hit or miss at each cutoff, latency                                                           |

`evals/baseline.json` contains the path of one result file per suite. It does not contain loose numbers.

### 6.4 Runner

| Command                                | Effect                                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `kinlore-eval retrieval`               | Index the corpus into a temporary workspace, run the queries, write the result file.           |
| `kinlore-eval retrieval --reuse-index` | Skip indexing when the chunking and embedding settings are the same as in the last index.      |
| `kinlore-eval report`                  | Write the Markdown tables between the `evals` markers in `README.md`, from the baseline files. |
| `kinlore-eval report --check`          | Exit with a non-zero code when the README tables differ from the baseline files. CI runs it.   |

Regression rule: a metric is worse when it drops by 2 or more queries and the new value is outside the 95% interval of the baseline. Then the runner exits with a non-zero code.

### 6.5 Load run

The p95 target needs a larger index.

1. `kinlore-eval load` generates about 10,000 synthetic chunks with a fixed seed. Then it indexes them with the corpus.
2. It runs the `test` queries 10 times and reports p50 and p95 latency of the `search` tool.
3. Compare latency only between runs with the same hardware in `metadata`.

## 7. Settings

| Variable                      | Default                         |
| ----------------------------- | ------------------------------- |
| `KINLORE_EMBEDDING_PROVIDER`  | `local`                         |
| `KINLORE_EMBEDDING_MODEL`     | `intfloat/multilingual-e5-base` |
| `KINLORE_EMBEDDING_DIM`       | `768`                           |
| `KINLORE_CHUNK_TARGET_MIN`    | `400`                           |
| `KINLORE_CHUNK_TARGET_MAX`    | `600`                           |
| `KINLORE_CHUNK_OVERLAP_RATIO` | `0.15`                          |
| `KINLORE_SEARCH_CANDIDATES`   | `50`                            |
| `KINLORE_SEARCH_RRF_K`        | `60`                            |
| `KINLORE_RERANK_ENABLED`      | `false`                         |
