#!/usr/bin/env bash
# Test for scripts/codespaces-bootstrap.sh. No network, no sudo, no change to real repo files.
#
# CONTRACT for scripts/codespaces-bootstrap.sh (the implementer reads this as the spec):
#   1. The script finds the repository root from its own location (not from the current
#      directory). It works when it is run from any directory.
#   2. KINLORE_BOOTSTRAP_SKIP_INSTALL=1 skips every install step: pnpm install, uv sync,
#      graphify and the Claude Code CLI. The test sets it, so the script must not need
#      the network or any of these tools.
#   3. If deploy/.env is missing, the script copies deploy/.env.example to deploy/.env.
#   4. If deploy/.env exists, the script never overwrites or changes it.
#   5. The script is idempotent: a second run gives the same result and exit code 0.
#   6. The script never prints the value of an environment variable whose name matches
#      KEY, TOKEN, SECRET or PASSWORD (stdout and stderr).
#   7. The script exits 0 on success.
#   8. When the script CREATES deploy/.env, it fills every variable that is empty in the
#      example and whose name matches PASSWORD or SESSION_SECRET with a random value of at
#      least 24 characters. The value uses only [A-Za-z0-9+/_-]: no quote, space or "=".
#      The value is safe on one KEY=value line.
#   9. Other empty variables (provider API keys, Langfuse keys) stay empty. Variables that
#      already have a value in the example stay unchanged.
#  10. The generated passwords for the three database roles are distinct from each other.
#  11. The script never prints a generated value (stdout and stderr).
#  12. An existing deploy/.env is never changed, even when it has empty password values.
#  13. On a second run, the generated values stay the same.
#
# Usage: scripts/test-codespaces-bootstrap.sh
set -euo pipefail

REAL_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REAL_SCRIPT="$REAL_ROOT/scripts/codespaces-bootstrap.sh"

pass_count=0
fail_count=0

pass() { echo "PASS  $1"; pass_count=$((pass_count + 1)); }
fail() { echo "FAIL  $1: $2"; fail_count=$((fail_count + 1)); }

finish() {
  echo "----"
  echo "Summary: $pass_count passed, $fail_count failed"
  [ "$fail_count" -eq 0 ]
}

if [ ! -f "$REAL_SCRIPT" ]; then
  fail "0 scripts/codespaces-bootstrap.sh exists" "script is missing (behavior not implemented)"
  finish
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

FAKE_SECRET="fake-secret-value-123"
EXAMPLE_BODY=$'KINLORE_EXAMPLE=from-example\nKINLORE_DATABASE_URL=postgresql://example'

# new_layout <dir>: build a temporary repo layout with a copy of the script.
new_layout() {
  mkdir -p "$1/scripts" "$1/deploy"
  cp "$REAL_SCRIPT" "$1/scripts/codespaces-bootstrap.sh"
  printf '%s\n' "$EXAMPLE_BODY" > "$1/deploy/.env.example"
}

# run_script <dir> <outfile>: run the copied script with install steps skipped.
# The current directory is not the layout root, to prove that the script finds its own root.
run_script() {
  (
    cd "$TMP"
    env -i PATH="$PATH" HOME="$TMP/home" \
      KINLORE_BOOTSTRAP_SKIP_INSTALL=1 \
      ANTHROPIC_API_KEY="$FAKE_SECRET" \
      KINLORE_TEST_TOKEN="$FAKE_SECRET" \
      bash "$1/scripts/codespaces-bootstrap.sh"
  ) > "$2" 2>&1
}

mkdir -p "$TMP/home"

# 1. Missing deploy/.env is created from deploy/.env.example.
L1="$TMP/l1"; new_layout "$L1"
rc=0; run_script "$L1" "$TMP/out1" || rc=$?
if [ "$rc" -ne 0 ]; then
  fail "1 creates deploy/.env from deploy/.env.example" "exit code $rc"
elif [ ! -f "$L1/deploy/.env" ]; then
  fail "1 creates deploy/.env from deploy/.env.example" "deploy/.env was not created"
elif ! cmp -s "$L1/deploy/.env" "$L1/deploy/.env.example"; then
  fail "1 creates deploy/.env from deploy/.env.example" "deploy/.env differs from deploy/.env.example"
else
  pass "1 creates deploy/.env from deploy/.env.example"
fi

# 2. Existing deploy/.env is never overwritten.
L2="$TMP/l2"; new_layout "$L2"
printf 'KINLORE_SENTINEL=keep-me-123
KINLORE_DB_OWNER_PASSWORD=
' > "$L2/deploy/.env"
rc=0; run_script "$L2" "$TMP/out2" || rc=$?
if [ "$rc" -ne 0 ]; then
  fail "2 does not overwrite an existing deploy/.env" "exit code $rc"
elif [ "$(cat "$L2/deploy/.env")" != "$(printf 'KINLORE_SENTINEL=keep-me-123
KINLORE_DB_OWNER_PASSWORD=')" ]; then
  fail "2 does not overwrite an existing deploy/.env" "sentinel line or empty password line was changed"
else
  pass "2 does not overwrite an existing deploy/.env"
fi

# 3. A second run gives the same result and exit code 0.
L3="$TMP/l3"; new_layout "$L3"
rc1=0; run_script "$L3" "$TMP/out3a" || rc1=$?
first="$(cat "$L3/deploy/.env" 2>/dev/null || echo MISSING)"
rc2=0; run_script "$L3" "$TMP/out3b" || rc2=$?
second="$(cat "$L3/deploy/.env" 2>/dev/null || echo MISSING)"
if [ "$rc1" -ne 0 ] || [ "$rc2" -ne 0 ]; then
  fail "3 is idempotent (exit 0 on both runs)" "exit codes $rc1 and $rc2"
elif [ "$first" = "MISSING" ] || [ "$first" != "$second" ]; then
  fail "3 is idempotent (exit 0 on both runs)" "deploy/.env differs between runs or is missing"
else
  pass "3 is idempotent (exit 0 on both runs)"
fi

# 4. The script never prints the value of a secret-like variable.
leaked=0
for f in "$TMP"/out1 "$TMP"/out2 "$TMP"/out3a "$TMP"/out3b; do
  if [ -f "$f" ] && grep -qF "$FAKE_SECRET" "$f"; then leaked=1; fi
done
if [ ! -f "$TMP/out1" ]; then
  fail "4 does not print secret values" "no output captured"
elif [ "$leaked" -ne 0 ]; then
  fail "4 does not print secret values" "output contains the value of a KEY/TOKEN variable"
else
  pass "4 does not print secret values"
fi

# 5. The script does not depend on the current directory.
L5="$TMP/l5"; new_layout "$L5"
rc=0; run_script "$L5" "$TMP/out5" || rc=$?
if [ "$rc" -eq 0 ] && [ -f "$L5/deploy/.env" ] && [ ! -f "$TMP/deploy/.env" ]; then
  pass "5 finds the repository root from its own location"
else
  fail "5 finds the repository root from its own location" "exit code $rc, or deploy/.env was written in the wrong place"
fi

# Layout with an example that has empty passwords (checks 6 to 10).
PW_EXAMPLE=$'KINLORE_DB_OWNER_PASSWORD=\nKINLORE_DB_APP_PASSWORD=\nKINLORE_DB_AI_PASSWORD=\nKINLORE_ADMIN_PASSWORD=\nKINLORE_SESSION_SECRET=\nOPENAI_API_KEY=\nKINLORE_ADMIN_EMAIL=admin@kinlore.local\nKINLORE_PRESET_PASSWORD=already-set'
L6="$TMP/l6"; new_layout "$L6"
printf '%s\n' "$PW_EXAMPLE" > "$L6/deploy/.env.example"
rc=0; run_script "$L6" "$TMP/out6a" || rc=$?
env6() { grep -E "^$1=" "$L6/deploy/.env" 2>/dev/null | head -n 1 | cut -d= -f2- || true; }
first6="$(cat "$L6/deploy/.env" 2>/dev/null || echo MISSING)"

# 6. Empty PASSWORD and SESSION_SECRET variables get a random, safe value of 24+ characters.
bad=""
for k in KINLORE_DB_OWNER_PASSWORD KINLORE_DB_APP_PASSWORD KINLORE_DB_AI_PASSWORD KINLORE_ADMIN_PASSWORD KINLORE_SESSION_SECRET; do
  v="$(env6 "$k")"
  if ! printf '%s' "$v" | grep -qE '^[A-Za-z0-9+/_-]{24,}$'; then bad="$bad $k"; fi
done
if [ "$rc" -ne 0 ]; then
  fail "6 fills empty PASSWORD and SESSION_SECRET variables" "exit code $rc"
elif [ -n "$bad" ]; then
  fail "6 fills empty PASSWORD and SESSION_SECRET variables" "empty or unsafe value for:$bad"
else
  pass "6 fills empty PASSWORD and SESSION_SECRET variables"
fi

# 7. The three database passwords are distinct (and non-empty).
o="$(env6 KINLORE_DB_OWNER_PASSWORD)"; a="$(env6 KINLORE_DB_APP_PASSWORD)"; i="$(env6 KINLORE_DB_AI_PASSWORD)"
if [ -z "$o" ] || [ -z "$a" ] || [ -z "$i" ]; then
  fail "7 database passwords are distinct" "a database password is empty"
elif [ "$o" = "$a" ] || [ "$o" = "$i" ] || [ "$a" = "$i" ]; then
  fail "7 database passwords are distinct" "two database passwords are equal"
else
  pass "7 database passwords are distinct"
fi

# 8. Other empty variables stay empty. Variables with a value stay unchanged.
if [ ! -f "$L6/deploy/.env" ]; then
  fail "8 leaves other variables unchanged" "deploy/.env was not created"
elif [ -z "$(env6 KINLORE_SESSION_SECRET)" ]; then
  fail "8 leaves other variables unchanged" "generation did not run (KINLORE_SESSION_SECRET is empty)"
elif [ -n "$(env6 OPENAI_API_KEY)" ]; then
  fail "8 leaves other variables unchanged" "OPENAI_API_KEY was filled"
elif [ "$(env6 KINLORE_ADMIN_EMAIL)" != "admin@kinlore.local" ] || [ "$(env6 KINLORE_PRESET_PASSWORD)" != "already-set" ]; then
  fail "8 leaves other variables unchanged" "a variable with a value was changed"
else
  pass "8 leaves other variables unchanged"
fi

# 9. The script never prints a generated value.
leaked=0; checked=0
for k in KINLORE_DB_OWNER_PASSWORD KINLORE_DB_APP_PASSWORD KINLORE_DB_AI_PASSWORD KINLORE_ADMIN_PASSWORD KINLORE_SESSION_SECRET; do
  v="$(env6 "$k")"
  if [ -n "$v" ]; then
    checked=$((checked + 1))
    if grep -qF -- "$v" "$TMP/out6a"; then leaked=1; fi
  fi
done
if [ "$checked" -eq 0 ]; then
  fail "9 does not print generated values" "no generated value to check (generation did not run)"
elif [ "$leaked" -ne 0 ]; then
  fail "9 does not print generated values" "output contains a generated value"
else
  pass "9 does not print generated values"
fi

# 10. A second run keeps the generated values.
rc=0; run_script "$L6" "$TMP/out6b" || rc=$?
second6="$(cat "$L6/deploy/.env" 2>/dev/null || echo MISSING)"
if [ "$rc" -ne 0 ]; then
  fail "10 keeps generated values on a second run" "exit code $rc"
elif [ -z "$(env6 KINLORE_DB_OWNER_PASSWORD)" ]; then
  fail "10 keeps generated values on a second run" "no generated value to compare (generation did not run)"
elif [ "$first6" != "$second6" ]; then
  fail "10 keeps generated values on a second run" "deploy/.env changed on the second run"
else
  pass "10 keeps generated values on a second run"
fi

finish
