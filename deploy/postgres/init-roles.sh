#!/bin/sh
# Runs once, when the Postgres volume is empty. Creates the application roles with LOGIN.
# The first migration creates them NOLOGIN when they do not exist (dev and test databases).
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_pw="$KINLORE_DB_APP_PASSWORD" -v ai_pw="$KINLORE_DB_AI_PASSWORD" <<'SQL'
CREATE ROLE app_user LOGIN NOBYPASSRLS PASSWORD :'app_pw';
CREATE ROLE ai_user LOGIN NOBYPASSRLS PASSWORD :'ai_pw';
SQL
