-- Hand-written SQL that runs AFTER the Prisma-generated DDL in the first migration.
-- RLS, vector and full-text indexes, views and grants. See docs/DATA_MODEL.md.

-- ── Full-text search column (replaces the plain column that Prisma creates) ──
ALTER TABLE "rag"."chunks" DROP COLUMN "search_tsv";
ALTER TABLE "rag"."chunks" ADD COLUMN "search_tsv" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple', public.unaccent_immutable(coalesce("context_header", '') || ' ' || coalesce("content", '')))
  ) STORED;
CREATE INDEX "chunks_search_tsv_gin" ON "rag"."chunks" USING gin ("search_tsv");

-- ── Vector index ──
CREATE INDEX "chunks_embedding_hnsw" ON "rag"."chunks" USING hnsw ("embedding" vector_cosine_ops);

-- ── Row-level security ──
-- Fail closed: without app.workspace_id, current_setting(..., true) is NULL and no row matches.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'core.members', 'core.assets', 'core.asset_versions', 'core.asset_files', 'core.drafts',
    'core.personal_access_tokens', 'core.audit_events',
    'rag.chunks', 'rag.ingestion_jobs', 'rag.scan_results'
  ] LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY workspace_isolation ON %s '
      'USING (workspace_id = nullif(current_setting(''app.workspace_id'', true), '''')::uuid) '
      'WITH CHECK (workspace_id = nullif(current_setting(''app.workspace_id'', true), '''')::uuid)', t);
  END LOOP;
END $$;

-- The workspaces table: a session sees only its own workspace.
ALTER TABLE "core"."workspaces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "core"."workspaces" FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_self ON "core"."workspaces"
  USING (id = nullif(current_setting('app.workspace_id', true), '')::uuid);

-- ── Views for apps/ai (security_invoker: RLS of the base table applies) ──
CREATE VIEW "core"."assets_for_ai" WITH (security_invoker = true) AS
  SELECT id, workspace_id, type, slug, title, description, tags, current_version, trust_status, deleted_at
  FROM "core"."assets";
CREATE VIEW "core"."asset_versions_for_ai" WITH (security_invoker = true) AS
  SELECT id, workspace_id, asset_id, version, frontmatter, body, source_type, source_uri, review_state
  FROM "core"."asset_versions";
CREATE VIEW "core"."asset_files_for_ai" WITH (security_invoker = true) AS
  SELECT id, workspace_id, asset_version_id, path, content, media_type
  FROM "core"."asset_files";
CREATE VIEW "core"."tokens_for_ai" WITH (security_invoker = true) AS
  SELECT id, workspace_id, user_id, token_hash, scopes, expires_at, revoked_at
  FROM "core"."personal_access_tokens";

-- ── Grants ──
GRANT USAGE ON SCHEMA "core" TO app_user, ai_user;
GRANT USAGE ON SCHEMA "rag" TO ai_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA "core" TO app_user;
REVOKE UPDATE, DELETE ON "core"."audit_events" FROM app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA "rag" TO ai_user;
GRANT SELECT ON "core"."assets_for_ai", "core"."asset_versions_for_ai",
  "core"."asset_files_for_ai", "core"."tokens_for_ai" TO ai_user;

-- M-1 only (ADR-0003): the temporary REST API in apps/ai writes core tables.
-- The M0 migration revokes these grants.
GRANT SELECT, INSERT, UPDATE, DELETE ON
  "core"."workspaces", "core"."users", "core"."members", "core"."assets", "core"."asset_versions",
  "core"."asset_files", "core"."drafts", "core"."personal_access_tokens" TO ai_user;
GRANT INSERT, SELECT ON "core"."audit_events" TO ai_user;
