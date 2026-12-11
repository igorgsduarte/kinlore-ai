"""FastAPI application: health, M-1 REST API, chat SSE and the MCP endpoint."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from mcp.server.transport_security import TransportSecuritySettings

from kinlore_ai import __version__
from kinlore_ai.mcp.server import create_mcp_server
from kinlore_ai.settings import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    mcp = create_mcp_server()
    mcp_app = mcp.streamable_http_app(
        streamable_http_path="/",
        stateless_http=True,
        transport_security=TransportSecuritySettings(
            allowed_hosts=settings.allowed_hosts,
            allowed_origins=settings.allowed_origins,
        ),
    )

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncGenerator[None]:
        async with mcp.session_manager.run():
            yield

    app = FastAPI(title="Kinlore AI", version=__version__, lifespan=lifespan)

    @app.get("/healthz", tags=["health"])
    async def healthz() -> dict[str, str]:  # pyright: ignore[reportUnusedFunction]
        return {"status": "ok", "version": __version__}

    app.mount("/mcp", mcp_app)
    return app
