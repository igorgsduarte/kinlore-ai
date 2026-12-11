# ADR-0009: Heading-based chunking with metadata and contextual headers

Status: Accepted (2026-12-10)

## Context

Team documents are mostly Markdown with headings. Fixed-size chunks cut sections in the middle and lose context. The maintainer asked for chunk metadata and an overlap window.

## Decision

Split on Markdown headings. Target 400 to 600 tokens. Overlap about 15% inside one section only. Keep code blocks and tables whole. Prefix the embedding input with the title and the heading path. Store rich metadata columns. Read all limits from settings so that the evaluation can tune them.

## Consequences

- Chunks follow the author's structure.
- Neighbor expansion can add context at query time.
- More metadata columns to keep in sync.

## Alternatives considered

- Fixed-size chunks: simple, but cut context.
- Semantic chunking with an LLM: slow and costly at ingestion.
