import { expect, test } from "@playwright/test";

import { DEMO_SCRIPT_FILE, FIXTURES_DIR, readJsonFixture } from "./fake-llm";
import { FIXTURES_DIR_ENV } from "./stack";

// Smoke check of the compose stack for docs/PRD.md section 7. The demo steps are in their own spec files.
// No browser (SL-33, acceptance criterion 3): the checks use the Playwright `request` API.
//
// Phase A of M-1 (ROADMAP.md, docs/BACKLOG.md section 3): the stack of SL-32 serves the REST API and
// /mcp only. The web build comes in phase B (SL-27). SL-36 checks that the stack serves the web build.

interface DemoScript {
  mcp: { endpoint: string };
}

function fixturesDir(): string {
  return process.env[FIXTURES_DIR_ENV] ?? FIXTURES_DIR;
}

const script = readJsonFixture(DEMO_SCRIPT_FILE, fixturesDir()) as DemoScript;

test.describe("the compose stack serves the phase A endpoints", { tag: "@demo" }, () => {
  test("GET /healthz answers 200", async ({ request }) => {
    const response = await request.get("/healthz");
    expect(response.status(), "GET /healthz on the compose stack must answer 200").toBe(200);
  });

  test("the MCP endpoint is reachable", async ({ request }) => {
    // An MCP initialize request without a token. mcp-search-quarantine.spec.ts tests the auth rules.
    // Here, 401 is also a correct answer: it shows that the endpoint exists.
    const response = await request.post(script.mcp.endpoint, {
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      data: {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "kinlore-demo-e2e", version: "0.0.0" },
        },
      },
    });
    expect(
      [200, 401],
      `POST ${script.mcp.endpoint} must reach the MCP server, got ${String(response.status())}`,
    ).toContain(response.status());
  });
});
