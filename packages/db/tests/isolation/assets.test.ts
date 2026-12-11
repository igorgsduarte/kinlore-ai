// RLS isolation test for core.assets. Template for every tenant table
// (kinlore-migration skill, step 6). Needs a migrated database:
// KINLORE_TEST_DATABASE_URL=postgresql://kinlore_owner:...@localhost:5432/kinlore_test
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.KINLORE_TEST_DATABASE_URL;

describe.skipIf(!url)("RLS: core.assets", () => {
  const client = new pg.Client({ connectionString: url });
  let workspaceA = "";
  let workspaceB = "";

  beforeAll(async () => {
    await client.connect();
    const user = await client.query<{ id: string }>(
      "INSERT INTO core.users (email, display_name, updated_at) VALUES ($1, 'Test', now()) RETURNING id",
      [`rls-${String(Date.now())}@test.local`],
    );
    const userId = user.rows[0]?.id;
    const ids: string[] = [];
    // The owner role bypasses nothing (FORCE RLS), so set the workspace before each insert.
    for (const slug of [`a-${String(Date.now())}`, `b-${String(Date.now())}`]) {
      const ws = await client.query<{ id: string }>("SELECT uuid_generate_v7() AS id");
      const id = ws.rows[0]?.id ?? "";
      await client.query("SELECT set_config('app.workspace_id', $1, false)", [id]);
      await client.query(
        "INSERT INTO core.workspaces (id, slug, name, updated_at) VALUES ($1, $2, $2, now())",
        [id, slug],
      );
      await client.query(
        "INSERT INTO core.assets (workspace_id, type, slug, title, created_by, updated_at) VALUES ($1, 'prompt', 'p', 'P', $2, now())",
        [id, userId],
      );
      ids.push(id);
    }
    [workspaceA = "", workspaceB = ""] = ids;
  });

  afterAll(async () => {
    await client.end();
  });

  async function asAppUser<T>(workspaceId: string, fn: () => Promise<T>): Promise<T> {
    await client.query("BEGIN");
    try {
      await client.query("SET LOCAL ROLE app_user");
      await client.query("SELECT set_config('app.workspace_id', $1, true)", [workspaceId]);
      return await fn();
    } finally {
      await client.query("ROLLBACK");
    }
  }

  it("returns only rows of the session workspace", async () => {
    const rows = await asAppUser(workspaceA, async () => {
      const r = await client.query<{ workspace_id: string }>(
        "SELECT workspace_id FROM core.assets",
      );
      return r.rows;
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.workspace_id === workspaceA)).toBe(true);
  });

  it("rejects an insert for another workspace", async () => {
    await expect(
      asAppUser(workspaceA, () =>
        client.query(
          "INSERT INTO core.assets (workspace_id, type, slug, title, created_by, updated_at) SELECT $1, 'prompt', 'x', 'X', created_by, now() FROM core.assets LIMIT 1",
          [workspaceB],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("returns no rows without a workspace setting", async () => {
    await client.query("BEGIN");
    try {
      await client.query("SET LOCAL ROLE app_user");
      await client.query("SELECT set_config('app.workspace_id', '', true)");
      const r = await client.query("SELECT 1 FROM core.assets");
      expect(r.rowCount).toBe(0);
    } finally {
      await client.query("ROLLBACK");
    }
  });
});
