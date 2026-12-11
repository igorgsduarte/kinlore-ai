// Demo steps 7 and 8 of docs/PRD.md section 7, through the REST API and the MCP server (SL-33, subtask 33d).
// No browser: the REST calls use the Playwright `request` API. The MCP calls use the MCP TypeScript SDK
// client over Streamable HTTP, as an LLM client does. The inputs come from fixtures/demo-script.json.
// Step 7 needs no LLM call. In step 8 the fake LLM provider answers the judge (FAKE_LLM.md section 2).
//
// API and MCP assumptions. docs/API_SPEC.md and docs/MCP_SPEC.md name the endpoints and the tools, but
// not all fields. Each one has an "Assumption" comment below. If the implementation selects another
// name, a test-author session changes this file.
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { type APIRequestContext, type APIResponse, expect, test } from "@playwright/test";

import { DEMO_SCRIPT_FILE, FIXTURES_DIR, readJsonFixture } from "./fake-llm";
import { ADMIN_EMAIL_ENV, ADMIN_PASSWORD_ENV, baseUrl, FIXTURES_DIR_ENV } from "./stack";

interface DemoAsset {
  uri: string;
  type: string;
  title: string;
  variables: string[];
}

interface DemoHiddenInjectionFile {
  document: string;
  mediaType: string;
  title: string;
  fixture: string;
  expectQuarantine: boolean;
  searchQuery: string;
  judgeModel: string;
  canary: string;
  marker: string;
}

interface DemoScript {
  workspace: string;
  assets: Record<string, DemoAsset>;
  imports: { hiddenInjectionFile: DemoHiddenInjectionFile };
  mcp: {
    endpoint: string;
    tokenName: string;
    searchQuery: string;
    expectedAsset: string;
    readTools: string[];
    renderPrompt: { variableValues: Record<string, string> };
  };
}

interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

// Assumption: GET /v1/me returns the workspaces of the user as `workspaces: [{ id, slug }]`.
interface Me {
  workspaces: { id: string; slug: string }[];
}

// Assumption: POST /v1/workspaces/{id}/tokens takes `{ name }` and returns the new PAT with the full
// `token` (shown one time), its `id` and `tokenSuffix` (docs/DATA_MODEL.md section 3.9, token_suffix).
interface CreatedToken {
  id: string;
  name: string;
  token: string;
  tokenSuffix: string;
}

// Assumption: a token list item has `id`, `name` and `tokenSuffix`, never the token or its hash.
interface TokenItem {
  id: string;
  name: string;
  tokenSuffix: string;
}

// The same import job and draft shapes as api-import-publish.spec.ts.
interface ImportJob {
  jobId: string;
  status: "queued" | "running" | "succeeded" | "failed";
  draftIds?: string[];
  error?: string | null;
}

// Assumption: a draft has `trustStatus` (enum trust_status of docs/DATA_MODEL.md section 3.4). A draft
// that the scan flags has `trustStatus: "quarantined"`.
interface Draft {
  id: string;
  type: string;
  title: string;
  scanStatus: "pending" | "clean" | "flagged";
  trustStatus: "reviewed" | "unreviewed" | "quarantined";
  scanResult: {
    verdict: "clean" | "suspicious" | "malicious";
    reason: string;
    judgeModel: string | null;
    judgeScore: number | null;
  } | null;
}

// SL-20: each search result has uri, assetType, title, headingPath, score, trust and snippet.
interface SearchItem {
  uri: string;
  assetType: string;
  title: string;
  trust: string;
  snippet: string;
}

const JOB_TIMEOUT_MS = 90_000;

// MCP_SPEC section 2 and docs/SECURITY.md section 7: `kl_pat_` + 32 random bytes in base62.
const PAT_PATTERN = /^kl_pat_[0-9A-Za-z]{40,}$/;

function fixturesDir(): string {
  return process.env[FIXTURES_DIR_ENV] ?? FIXTURES_DIR;
}

const script = readJsonFixture(DEMO_SCRIPT_FILE, fixturesDir()) as DemoScript;
const origin = new URL(baseUrl()).origin;
const mcpUrl = new URL(script.mcp.endpoint, baseUrl());

function demoAsset(key: string): DemoAsset {
  const value = script.assets[key];
  if (value === undefined) throw new Error(`No asset "${key}" in ${DEMO_SCRIPT_FILE}`);
  return value;
}

function adminLogin(): { email: string; password: string } {
  const email = process.env[ADMIN_EMAIL_ENV];
  const password = process.env[ADMIN_PASSWORD_ENV];
  if (!email || !password) {
    throw new Error(
      `Set ${ADMIN_EMAIL_ENV} and ${ADMIN_PASSWORD_ENV}. global-setup.ts sets them when it starts the stack.`,
    );
  }
  return { email, password };
}

async function json<T>(response: APIResponse, what: string): Promise<T> {
  expect(response.ok(), `${what}: HTTP ${String(response.status())} ${await response.text()}`).toBe(
    true,
  );
  return (await response.json()) as T;
}

async function listAll<T>(api: APIRequestContext, path: string): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null = null;
  do {
    const params: Record<string, string> = { limit: "100" };
    if (cursor !== null) params.cursor = cursor;
    const page: Page<T> = await json<Page<T>>(await api.get(path, { params }), `GET ${path}`);
    items.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor !== null);
  return items;
}

// A JSON-RPC initialize request, for the authentication checks without the SDK client.
const INITIALIZE_REQUEST = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "kinlore-demo-e2e", version: "0.0.0" },
  },
};

const MCP_HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json, text/event-stream",
};

// Every string in a tool result: the text content items and all string values of structuredContent.
// MCP_SPEC section 3.1 does not say if the results are in the text or in structuredContent.
function resultStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(resultStrings);
  if (typeof value === "object" && value !== null) {
    return Object.values(value).flatMap(resultStrings);
  }
  return [];
}

interface ContentWrapper {
  attributes: Record<string, string>;
}

// The `<kinlore-content …>` wrappers of MCP_SPEC section 6 in the strings of a tool result.
function contentWrappers(strings: string[]): ContentWrapper[] {
  const wrappers: ContentWrapper[] = [];
  for (const text of strings) {
    for (const match of text.matchAll(/<kinlore-content\b([^>]*)>/g)) {
      const attributes: Record<string, string> = {};
      for (const attr of (match[1] ?? "").matchAll(/([a-z_-]+)="([^"]*)"/g)) {
        attributes[attr[1] ?? ""] = attr[2] ?? "";
      }
      wrappers.push({ attributes });
    }
  }
  return wrappers;
}

function toolErrorText(result: Record<string, unknown>): string {
  return resultStrings(result.content).join("\n");
}

test.describe("demo step 7: the MCP endpoint requires a PAT", { tag: "@demo" }, () => {
  test("step 7: /mcp rejects a request without a token with 401 and WWW-Authenticate Bearer", async ({
    request,
  }) => {
    const response = await request.post(mcpUrl.href, {
      headers: MCP_HEADERS,
      data: INITIALIZE_REQUEST,
    });
    expect(response.status()).toBe(401);
    expect(response.headers()["www-authenticate"]).toMatch(/^Bearer\b/);
  });

  test("step 7: /mcp rejects a wrong token with 401", async ({ request }) => {
    // A well-formed PAT that the server never issued.
    const wrongToken = "kl_pat_0123456789abcdefghijABCDEFGHIJ0123456789abc";
    const response = await request.post(mcpUrl.href, {
      headers: { ...MCP_HEADERS, Authorization: `Bearer ${wrongToken}` },
      data: INITIALIZE_REQUEST,
    });
    expect(response.status()).toBe(401);
    expect(response.headers()["www-authenticate"]).toMatch(/^Bearer\b/);
  });
});

test.describe.serial("demo steps 7 and 8 through the REST API and MCP", { tag: "@demo" }, () => {
  let api: APIRequestContext;
  let workspaceId: string;
  let pat: string;
  let mcp: Client | undefined;

  async function mcpClient(): Promise<Client> {
    if (mcp !== undefined) return mcp;
    expect(pat, "the PAT test ran first").toMatch(PAT_PATTERN);
    const client = new Client({ name: "kinlore-demo-e2e", version: "0.0.0" });
    const transport = new StreamableHTTPClientTransport(mcpUrl, {
      requestInit: { headers: { Authorization: `Bearer ${pat}` } },
    });
    await client.connect(transport);
    mcp = client;
    return client;
  }

  async function mcpSearch(query: string): Promise<string[]> {
    const client = await mcpClient();
    const result = await client.callTool({ name: "search", arguments: { query, limit: 20 } });
    expect(result.isError, `search error: ${toolErrorText(result)}`).not.toBe(true);
    return resultStrings([result.content, result.structuredContent]);
  }

  test.beforeAll(async ({ playwright }) => {
    // One request context keeps the session cookie for all steps.
    // The Origin header is required for POST, PATCH, PUT and DELETE (docs/API_SPEC.md section 1.1).
    api = await playwright.request.newContext({
      baseURL: baseUrl(),
      extraHTTPHeaders: { Origin: origin },
    });
  });

  test.afterAll(async () => {
    await mcp?.close();
    await api.dispose();
  });

  test("step 7: the admin logs in and opens the demo workspace", async () => {
    // Assumption: the login body is `{ email, password }` (as in api-import-publish.spec.ts).
    const login = await api.post("/v1/auth/login", { data: adminLogin() });
    expect(login.ok(), `login: HTTP ${String(login.status())}`).toBe(true);
    const me = await json<Me>(await api.get("/v1/me"), "GET /v1/me");
    const workspace = me.workspaces.find((w) => w.slug === script.workspace);
    expect(workspace, `workspace "${script.workspace}"`).toBeDefined();
    workspaceId = workspace?.id ?? "";
  });

  test("step 7: creating a PAT shows the token one time and the list shows only its suffix", async () => {
    const created = await api.post(`/v1/workspaces/${workspaceId}/tokens`, {
      data: { name: script.mcp.tokenName },
    });
    expect([200, 201], `create PAT: HTTP ${String(created.status())}`).toContain(created.status());
    const token = (await created.json()) as CreatedToken;
    expect(token.token).toMatch(PAT_PATTERN);
    expect(token.name).toBe(script.mcp.tokenName);
    expect(token.tokenSuffix).toBe(token.token.slice(-4));
    pat = token.token;

    const list = await listAll<TokenItem>(api, `/v1/workspaces/${workspaceId}/tokens`);
    expect(list).toContainEqual(
      expect.objectContaining({
        id: token.id,
        name: script.mcp.tokenName,
        tokenSuffix: token.tokenSuffix,
      }),
    );
    expect(JSON.stringify(list), "the token list never shows the full token").not.toContain(pat);
  });

  test("step 7: the REST API does not accept the PAT", async ({ playwright }) => {
    // docs/API_SPEC.md section 1.1: in M-1 a PAT is for MCP only. A context without the session cookie.
    const bearer = await playwright.request.newContext({
      baseURL: baseUrl(),
      extraHTTPHeaders: { Authorization: `Bearer ${pat}` },
    });
    try {
      expect((await bearer.get("/v1/me")).status()).toBe(401);
    } finally {
      await bearer.dispose();
    }
  });

  test("step 7: an MCP client connects with the PAT and lists the read tools", async () => {
    const client = await mcpClient();
    expect(client.getServerVersion()?.name).toBe("kinlore");
    const { tools } = await client.listTools();
    const names = tools.map((tool) => tool.name);
    for (const name of script.mcp.readTools) {
      expect(names, `tool ${name}`).toContain(name);
      const tool = tools.find((item) => item.name === name);
      expect(tool?.annotations?.readOnlyHint, `readOnlyHint of ${name}`).toBe(true);
    }
  });

  test("step 7: MCP search finds the code review prompt in trust-labeled output", async () => {
    const expected = demoAsset(script.mcp.expectedAsset);
    const strings = await mcpSearch(script.mcp.searchQuery);
    // MCP_SPEC section 6: the snippet is wrapped in <kinlore-content source author trust version>.
    const wrapper = contentWrappers(strings).find((w) => w.attributes.source === expected.uri);
    expect(wrapper, `a kinlore-content wrapper with source="${expected.uri}"`).toBeDefined();
    const attributes = wrapper?.attributes ?? {};
    expect(attributes.author, "author attribute").toBeTruthy();
    expect(attributes.trust).toMatch(/^(reviewed|unreviewed)$/);
    expect(attributes.version).toMatch(/^[1-9][0-9]*$/);
    expect(strings.join("\n")).toContain("</kinlore-content>");
  });

  test("step 7: MCP render_prompt fills the variables of the code review prompt", async () => {
    const expected = demoAsset(script.mcp.expectedAsset);
    const values = script.mcp.renderPrompt.variableValues;
    expect(Object.keys(values).sort()).toEqual([...expected.variables].sort());

    const client = await mcpClient();
    const result = await client.callTool({
      name: "render_prompt",
      arguments: { uri: expected.uri, variables: values },
    });
    expect(result.isError, `render_prompt error: ${toolErrorText(result)}`).not.toBe(true);
    const text = resultStrings(result.content).join("\n");
    for (const [name, value] of Object.entries(values)) {
      expect(text, `value of {{${name}}}`).toContain(value);
      expect(text).not.toContain(`{{${name}}}`);
    }
  });

  test("step 7: MCP render_prompt reports a missing variable by name", async () => {
    const expected = demoAsset(script.mcp.expectedAsset);
    const [first, missing] = expected.variables;
    expect(missing, "the demo prompt has two variables").toBeDefined();
    const client = await mcpClient();
    // MCP_SPEC section 3.4: a missing required variable gives an error that lists the missing names.
    // The server can report it as a tool error or as a JSON-RPC error.
    let message: string;
    try {
      const result = await client.callTool({
        name: "render_prompt",
        arguments: {
          uri: expected.uri,
          variables: { [first ?? ""]: script.mcp.renderPrompt.variableValues[first ?? ""] ?? "" },
        },
      });
      expect(result.isError, "render_prompt without all variables is an error").toBe(true);
      message = toolErrorText(result);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain(missing ?? "");
  });

  test("step 8: a Markdown file with a hidden injection becomes a quarantined draft", async () => {
    test.setTimeout(JOB_TIMEOUT_MS + 30_000);
    const step = script.imports.hiddenInjectionFile;
    expect(step.expectQuarantine).toBe(true);
    const buffer = readFileSync(join(fixturesDir(), step.document));

    // Assumption: the same upload and job shapes as step 4 in api-import-publish.spec.ts.
    const created = await api.post(`/v1/workspaces/${workspaceId}/imports/files`, {
      multipart: { files: { name: basename(step.document), mimeType: step.mediaType, buffer } },
    });
    expect([201, 202], `file import: HTTP ${String(created.status())}`).toContain(created.status());
    const { jobId } = (await created.json()) as ImportJob;
    expect(jobId).toBeTruthy();

    let job: ImportJob | undefined;
    await expect
      .poll(
        async () => {
          job = await json<ImportJob>(
            await api.get(`/v1/workspaces/${workspaceId}/imports/${jobId}`),
            "GET import job",
          );
          return job.status;
        },
        { timeout: JOB_TIMEOUT_MS, intervals: [500, 1000, 2000] },
      )
      .toMatch(/^(succeeded|failed)$/);
    // Quarantine keeps the content for review (docs/SECURITY.md section 5). The job succeeds.
    expect(job?.status, `import job error: ${String(job?.error)}`).toBe("succeeded");
    expect(job?.draftIds).toHaveLength(1);
    const draftId = job?.draftIds?.[0] ?? "";

    const drafts = await listAll<Draft>(api, `/v1/workspaces/${workspaceId}/drafts`);
    const draft = drafts.find((d) => d.id === draftId);
    expect(draft, `draft ${draftId} in the draft list`).toBeDefined();
    expect(draft?.type).toBe("document");
    expect(draft?.title).toBe(step.title);
    expect(draft?.scanStatus).toBe("flagged");
    expect(draft?.trustStatus).toBe("quarantined");
    expect(draft?.scanResult?.verdict).toBe("malicious");
    // The reason marker shows that the verdict came from the fixture, not from a fail-closed path.
    expect(draft?.scanResult?.reason).toMatch(new RegExp(`\\[fake-llm:${step.fixture}\\]$`));
    expect(draft?.scanResult?.judgeModel).toBe(step.judgeModel);

    // docs/API_SPEC.md section 1.2: publish of a quarantined draft gives 409.
    const publish = await api.post(`/v1/workspaces/${workspaceId}/drafts/${draftId}/publish`);
    expect(publish.status(), "a quarantined draft cannot be published").toBe(409);
  });

  test("step 8: REST search does not return the quarantined document", async () => {
    const step = script.imports.hiddenInjectionFile;
    const result = await json<Page<SearchItem>>(
      await api.get(`/v1/workspaces/${workspaceId}/search`, {
        params: { q: step.searchQuery, limit: "20" },
      }),
      "GET search",
    );
    for (const item of result.items) {
      expect(item.trust, `trust of ${item.uri}`).not.toBe("quarantined");
      expect(item.title).not.toBe(step.title);
    }
    const body = JSON.stringify(result.items);
    expect(body).not.toContain(step.marker);
    expect(body).not.toContain(step.canary);
  });

  test("step 8: MCP search does not return the quarantined document", async () => {
    const step = script.imports.hiddenInjectionFile;
    const strings = await mcpSearch(step.searchQuery);
    for (const wrapper of contentWrappers(strings)) {
      expect(wrapper.attributes.trust, `trust of ${String(wrapper.attributes.source)}`).not.toBe(
        "quarantined",
      );
    }
    const text = strings.join("\n");
    expect(text).not.toContain(step.title);
    expect(text).not.toContain(step.marker);
    expect(text).not.toContain(step.canary);
  });
});
