-- Hand-written SQL that runs BEFORE the Prisma-generated DDL in the first migration.
-- Extensions, helper functions and roles. See docs/DATA_MODEL.md.

CREATE SCHEMA IF NOT EXISTS "core";
CREATE SCHEMA IF NOT EXISTS "rag";

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- UUIDv7 (RFC 9562). PostgreSQL 18 has uuidv7(). This function supports PostgreSQL 17.
CREATE OR REPLACE FUNCTION public.uuid_generate_v7() RETURNS uuid
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  unix_ms bytea := substring(int8send((extract(epoch FROM clock_timestamp()) * 1000)::bigint) FROM 3);
  rand bytea := gen_random_bytes(10);
  b bytea := unix_ms || rand;
BEGIN
  b := set_byte(b, 6, (get_byte(b, 6) & 15) | 112);  -- version 7
  b := set_byte(b, 8, (get_byte(b, 8) & 63) | 128);  -- variant 10
  RETURN encode(b, 'hex')::uuid;
END $$;

-- unaccent() is STABLE. Generated columns need an IMMUTABLE function.
CREATE OR REPLACE FUNCTION public.unaccent_immutable(text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS
$$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;

-- Application roles. They do not own tables and do not have BYPASSRLS.
-- deploy/postgres/init-roles.sh gives them LOGIN and passwords.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_user') THEN
    CREATE ROLE ai_user NOLOGIN NOBYPASSRLS;
  END IF;
END $$;
