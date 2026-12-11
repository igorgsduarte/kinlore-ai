"""Provider interfaces. See AGENTS.md section 5, rule 11."""

from dataclasses import dataclass, field
from typing import Literal, Protocol


class EmbeddingProvider(Protocol):
    """Turns text into L2-normalized vectors. Applies model-specific prefixes itself."""

    @property
    def model_name(self) -> str: ...

    @property
    def dimension(self) -> int: ...

    async def embed_documents(self, texts: list[str]) -> list[list[float]]: ...

    async def embed_query(self, text: str) -> list[float]: ...


class Reranker(Protocol):
    async def rerank(self, query: str, texts: list[str]) -> list[float]: ...


@dataclass(frozen=True)
class ScanVerdict:
    verdict: Literal["clean", "suspicious", "malicious"]
    score: float
    reason: str
    rule_ids: list[str] = field(default_factory=list[str])


class InjectionDetector(Protocol):
    async def scan(self, text: str) -> ScanVerdict: ...


class SourceParser(Protocol):
    """Converts raw bytes of one content type to Markdown."""

    media_types: frozenset[str]

    def parse(self, data: bytes) -> str: ...
