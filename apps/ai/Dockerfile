# syntax=docker/dockerfile:1
# Build context: repository root (see deploy/compose.yaml).
FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim AS build
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
WORKDIR /app
COPY apps/ai/pyproject.toml apps/ai/uv.lock apps/ai/README.md ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev --extra local --no-install-project
COPY apps/ai/src ./src
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev --extra local

FROM python:3.13-slim-bookworm
RUN useradd --create-home --uid 10001 kinlore
WORKDIR /app
COPY --from=build --chown=kinlore:kinlore /app /app
ENV PATH="/app/.venv/bin:$PATH" KINLORE_HOST=0.0.0.0 KINLORE_PORT=8000
USER kinlore
EXPOSE 8000
HEALTHCHECK CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')"]
CMD ["kinlore-ai", "serve"]
