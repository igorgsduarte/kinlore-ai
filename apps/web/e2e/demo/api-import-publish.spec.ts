// Demo steps 2 to 4 of docs/PRD.md section 7, through the REST API only (SL-33, subtask 33c).
// No browser: the steps use the Playwright `request` API. Paths and fields come from docs/API_SPEC.md.
// The inputs come from fixtures/demo-script.json. Step 4 needs no LLM call (FAKE_LLM.md section 2).
//
// API assumptions. docs/API_SPEC.md names the endpoints but not all fields. Where it gives no name,
// the spec uses the closest name of the spec or of docs/DATA_MODEL.md (camelCase). Each one has an
// "Assumption" comment below. If the implementation selects another name, a test-author session
// changes this file.
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";

import { type APIRequestContext, type APIResponse, expect, test } from "@playwright/test";

import { DEMO_SCRIPT_FILE, FIXTURES_DIR, readJsonFixture } from "./fake-llm";
import { ADMIN_EMAIL_ENV, ADMIN_PASSWORD_ENV, baseUrl, FIXTURES_DIR_ENV } from "./stack";

interface DemoAsset {
  type: string;
  title: string;
}

interface DemoFileImport {
  document: string;
  mediaType: string;
  title: string;
  fixture: string;
  expectQuarantine: boolean;
  searchQuery: string;
}

interface DemoScript {
  workspace: string;
  library: { minPublishedAssets: number; maxPublishedAssets: number; assetTypes: string[] };
  assets: Record<string, DemoAsset>;
  imports: { clean: DemoFileImport };
}

interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

// Assumption: GET /v1/me returns the workspaces of the user as `workspaces: [{ id, slug }]`.
interface Me {
  workspaces: { id: string; slug: string }[];
}

// Assumption: an asset list item has `id`, `type` and `title` (docs/DATA_MODEL.md, table assets).
interface AssetItem {
  id: string;
  type: string;
  title: string;
}

// Assumption: an import job has `jobId`, `status` (enum of docs/DATA_MODEL.md section 4.2) and
// `draftIds`, the drafts that the job created.
interface ImportJob {
  jobId: string;
  status: "queued" | "running" | "succeeded" | "failed";
  draftIds?: string[];
  error?: string | null;
}

// Assumption: a draft has `scanStatus` (docs/DATA_MODEL.md section 3.7) and `scanResult`, the latest
// row of rag.scan_results for the draft (section 4.3) in camelCase.
interface Draft {
  id: string;
  type: string;
  title: string;
  scanStatus: "pending" | "clean" | "flagged";
  scanResult: {
    verdict: "clean" | "suspicious" | "malicious";
    reason: string;
    judgeModel: string | null;
    judgeScore: number | null;
  } | null;
}

// Assumption: publish returns the new version as `{ assetId, version }`.
interface PublishResult {
  assetId: string;
  version: number;
}

// Assumption: a search result item has `assetId` (the asset of the matched chunk).
interface SearchItem {
  assetId: string;
}

const JOB_TIMEOUT_MS = 90_000;
const INDEX_TIMEOUT_MS = 90_000;

function fixturesDir(): string {
  return process.env[FIXTURES_DIR_ENV] ?? FIXTURES_DIR;
}

const script = readJsonFixture(DEMO_SCRIPT_FILE, fixturesDir()) as DemoScript;
const origin = new URL(baseUrl()).origin;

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

test.describe.serial("demo steps 2 to 4 through the REST API", { tag: "@demo" }, () => {
  let api: APIRequestContext;
  let workspaceId: string;
  let draftId: string;
  let assetId: string;

  test.beforeAll(async ({ playwright }) => {
    // One request context keeps the session cookie for all steps.
    // The Origin header is required for POST, PATCH, PUT and DELETE (docs/API_SPEC.md section 1.1).
    api = await playwright.request.newContext({
      baseURL: baseUrl(),
      extraHTTPHeaders: { Origin: origin },
    });
  });

  test.afterAll(async () => {
    await api.dispose();
  });

  test("step 2: a request without a session gets 401", async () => {
    const response = await api.get("/v1/me");
    expect(response.status()).toBe(401);
    expect(response.headers()["content-type"]).toContain("application/problem+json");
  });

  test("step 2: a wrong password does not log in", async () => {
    const { email } = adminLogin();
    const response = await api.post("/v1/auth/login", {
      data: { email, password: "wrong-password-for-the-demo-test" },
    });
    expect(response.status()).toBe(401);
    expect((await api.get("/v1/me")).status()).toBe(401);
  });

  test("step 2: the admin logs in and gets a session cookie", async () => {
    // Assumption: the login body is `{ email, password }`.
    const response = await api.post("/v1/auth/login", { data: adminLogin() });
    expect(response.ok(), `login: HTTP ${String(response.status())}`).toBe(true);
    const cookie = response.headersArray().find((h) => h.name.toLowerCase() === "set-cookie");
    expect(cookie, "the login sets a session cookie").toBeDefined();
    expect(cookie?.value).toMatch(/HttpOnly/i);
    expect(cookie?.value).toMatch(/SameSite=Lax/i);

    const me = await json<Me>(await api.get("/v1/me"), "GET /v1/me");
    expect(me.workspaces.map((w) => w.slug)).toContain(script.workspace);
  });

  test("step 3: the seeded demo workspace has about 20 published assets of all four types", async () => {
    const me = await json<Me>(await api.get("/v1/me"), "GET /v1/me");
    const workspace = me.workspaces.find((w) => w.slug === script.workspace);
    expect(workspace, `workspace "${script.workspace}"`).toBeDefined();
    workspaceId = workspace?.id ?? "";

    // The asset list shows published assets. Drafts are in /drafts (docs/API_SPEC.md section 2.3).
    const assets = await listAll<AssetItem>(api, `/v1/workspaces/${workspaceId}/assets`);
    const { minPublishedAssets, maxPublishedAssets, assetTypes } = script.library;
    expect(assets.length).toBeGreaterThanOrEqual(minPublishedAssets);
    expect(assets.length).toBeLessThanOrEqual(maxPublishedAssets);
    expect([...new Set(assets.map((a) => a.type))].sort()).toEqual([...assetTypes].sort());

    for (const expected of Object.values(script.assets)) {
      expect(assets, `seeded asset "${expected.title}"`).toContainEqual(
        expect.objectContaining({ type: expected.type, title: expected.title }),
      );
    }
  });

  test("step 3: the asset list filters by type", async () => {
    for (const type of script.library.assetTypes) {
      const page = await json<Page<AssetItem>>(
        await api.get(`/v1/workspaces/${workspaceId}/assets`, { params: { type, limit: "100" } }),
        `GET assets?type=${type}`,
      );
      expect(page.items.length, `assets of type ${type}`).toBeGreaterThan(0);
      expect(page.items.every((a) => a.type === type)).toBe(true);
    }
  });

  test("step 4: a Markdown file import creates a document draft with a clean scan result", async () => {
    test.setTimeout(JOB_TIMEOUT_MS + 30_000);
    const step = script.imports.clean;
    const buffer = readFileSync(join(fixturesDir(), step.document));

    // Assumption: the upload is multipart/form-data with the field `files`, and the answer is the job.
    const created = await api.post(`/v1/workspaces/${workspaceId}/imports/files`, {
      multipart: {
        files: { name: basename(step.document), mimeType: step.mediaType, buffer },
      },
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
    expect(job?.status, `import job error: ${String(job?.error)}`).toBe("succeeded");
    expect(job?.draftIds).toHaveLength(1);
    draftId = job?.draftIds?.[0] ?? "";

    // docs/API_SPEC.md has no GET for one draft. The spec reads the draft list.
    const drafts = await listAll<Draft>(api, `/v1/workspaces/${workspaceId}/drafts`);
    const draft = drafts.find((d) => d.id === draftId);
    expect(draft, `draft ${draftId} in the draft list`).toBeDefined();
    expect(draft?.type).toBe("document");
    expect(draft?.title).toBe(step.title);
    expect(step.expectQuarantine).toBe(false);
    expect(draft?.scanStatus).toBe("clean");
    // docs/SECURITY.md section 5: a clean Markdown file passes the heuristics. Its score stays below
    // the judge threshold, and a file import is not a URL import. Thus the heuristic result is enough.
    // The spec does not require a judge verdict. If the judge runs, its verdict must also be clean.
    expect(draft?.scanResult, "the draft has a scan result").not.toBeNull();
    expect(draft?.scanResult?.verdict).toBe("clean");
  });

  test("step 4: publishing the clean draft creates version 1", async () => {
    const result = await json<PublishResult>(
      await api.post(`/v1/workspaces/${workspaceId}/drafts/${draftId}/publish`),
      "publish",
    );
    expect(result.version).toBe(1);
    assetId = result.assetId;

    const asset = await json<AssetItem>(
      await api.get(`/v1/workspaces/${workspaceId}/assets/${assetId}`),
      "GET asset",
    );
    expect(asset).toMatchObject({
      id: assetId,
      type: "document",
      title: script.imports.clean.title,
    });

    const drafts = await listAll<Draft>(api, `/v1/workspaces/${workspaceId}/drafts`);
    expect(
      drafts.map((d) => d.id),
      "a published draft leaves the draft list",
    ).not.toContain(draftId);
  });

  test("step 4: the search endpoint finds the published document", async () => {
    test.setTimeout(INDEX_TIMEOUT_MS + 30_000);
    // Publish starts indexing (docs/API_SPEC.md section 2.3). Wait until the chunks are searchable.
    await expect
      .poll(
        async () => {
          const result = await json<Page<SearchItem>>(
            await api.get(`/v1/workspaces/${workspaceId}/search`, {
              params: { q: script.imports.clean.searchQuery, type: "document", limit: "5" },
            }),
            "GET search",
          );
          return result.items.map((item) => item.assetId);
        },
        { timeout: INDEX_TIMEOUT_MS, intervals: [1000, 2000, 5000] },
      )
      .toContain(assetId);
  });
});
