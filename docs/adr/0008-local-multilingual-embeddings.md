# ADR-0008: Local multilingual embedding model behind an interface

Status: Accepted (2026-12-10)

## Context

Content is in English, Portuguese and Spanish. Self-hosted users may not want to send content to an external API. The model choice must be testable.

## Decision

Use a local multilingual model through the `EmbeddingProvider` interface. Default: `intfloat/multilingual-e5-base` (768 dimensions), to be confirmed by the first evaluation. Store `embedding_model` on each chunk. Never compare vectors from different models.

## Consequences

- Works offline and without an API key.
- CPU embedding is slower. The demo corpus is small.
- A model change needs a re-embed job, and a migration if the dimension changes.

## Alternatives considered

- OpenAI embeddings by default: needs a key and sends content outside.
- An English-only model: poor results for PT and ES.
