"""Typed configuration. All variables use the KINLORE_ prefix."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="KINLORE_", env_file=".env", extra="ignore")

    env: Literal["development", "test", "production"] = "development"
    host: str = "127.0.0.1"
    port: int = 8000
    # Host header values that the MCP endpoint accepts (DNS rebinding protection).
    allowed_hosts: list[str] = ["localhost:*", "127.0.0.1:*"]
    allowed_origins: list[str] = ["http://localhost:*", "http://127.0.0.1:*"]

    # Database. The ai_user role. It has no BYPASSRLS.
    database_url: SecretStr = SecretStr(
        "postgresql+psycopg://ai_user:ai_user@localhost:5432/kinlore"
    )

    # M-1 simple auth.
    admin_email: str = "admin@kinlore.local"
    admin_password: SecretStr | None = None
    session_secret: SecretStr | None = None
    default_workspace: str = "demo"

    # LLM. Format of init_chat_model: "<provider>:<model>".
    chat_model: str = "openai:gpt-5-mini"
    judge_model: str = "openai:gpt-5-nano"

    # Embeddings (see docs/RAG_SPEC.md section 7).
    embedding_provider: Literal["local", "openai", "ollama"] = "local"
    embedding_model: str = "intfloat/multilingual-e5-base"
    embedding_dim: int = 768

    # Chunking.
    chunk_target_min: int = 400
    chunk_target_max: int = 600
    chunk_overlap_ratio: float = Field(default=0.15, ge=0, le=0.5)

    # Retrieval.
    search_candidates: int = 50
    search_rrf_k: int = 60
    rerank_enabled: bool = False

    # Fetcher (see docs/SECURITY.md section 4).
    fetch_allow_http: bool = False
    fetch_max_bytes: int = 5 * 1024 * 1024
    fetch_timeout_seconds: float = 15.0

    # Langfuse. Optional: without keys, tracing is off and local prompt files are used.
    langfuse_public_key: str | None = None
    langfuse_secret_key: SecretStr | None = None
    langfuse_host: str = "https://cloud.langfuse.com"


@lru_cache
def get_settings() -> Settings:
    return Settings()
