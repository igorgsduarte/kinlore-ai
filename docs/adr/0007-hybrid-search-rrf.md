# ADR-0007: Hybrid search with Reciprocal Rank Fusion

Status: Accepted (2026-12-10)

## Context

Team content contains exact names (tool names, error codes, acronyms) and natural-language questions. Vector search misses exact terms. Full-text search misses paraphrases.

## Decision

Run pgvector HNSW search and Postgres full-text search (`simple` configuration with `unaccent`) in one SQL statement and fuse the lists with RRF (k = 60). A reranker is optional and stays off until the evaluation shows a gain of at least 0.03 in Recall@5 or MRR within the latency target.

## Consequences

- Better recall on mixed queries.
- No extra search engine.
- The evaluation must compare vector, hybrid and hybrid plus rerank.

## Alternatives considered

- Vector search only: misses exact terms.
- Elasticsearch or OpenSearch: extra container.
- Weighted score sum: needs score normalization and tuning.
