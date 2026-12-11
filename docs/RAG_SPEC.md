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

| Item     | Value                                                                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Corpus   | `evals/retrieval/corpus/`: about 40 public documents in EN, PT-BR and ES, plus sample prompts and skills                                                       |
| Queries  | `evals/retrieval/queries.jsonl`: about 50 labeled queries. Fields: `id`, `query`, `language`, `expected` (asset slugs or chunk IDs), `split` (`test` or `dev`) |
| Metrics  | Recall@5, MRR@10, p50 and p95 latency                                                                                                                          |
| Variants | `vector`, `hybrid`, `hybrid_rerank`                                                                                                                            |
| Baseline | `evals/baseline.json`                                                                                                                                          |
| Runner   | `kinlore-eval retrieval`                                                                                                                                       |
| Targets  | Recall@5 ≥ 0.85, MRR ≥ 0.70, p95 < 500 ms                                                                                                                      |

Rules: see the `kinlore-eval` skill. Report only the `test` split.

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
