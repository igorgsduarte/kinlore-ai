from fastapi.testclient import TestClient

from kinlore_ai.api.app import create_app


def test_healthz_returns_ok() -> None:
    with TestClient(create_app()) as client:
        response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_mcp_endpoint_is_mounted() -> None:
    with TestClient(create_app(), base_url="http://localhost:8000") as client:
        response = client.post(
            "/mcp/",
            headers={"Accept": "application/json, text/event-stream"},
            json={
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2025-06-18",
                    "capabilities": {},
                    "clientInfo": {"name": "test", "version": "0"},
                },
            },
        )
    assert response.status_code == 200
    assert "kinlore" in response.text


def test_mcp_rejects_unknown_host() -> None:
    with TestClient(create_app(), base_url="http://evil.example") as client:
        response = client.post("/mcp/", json={"jsonrpc": "2.0", "id": 1, "method": "ping"})
    assert response.status_code == 421
