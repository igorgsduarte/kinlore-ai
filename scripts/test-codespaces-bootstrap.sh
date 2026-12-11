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
printf 'KINLORE_SENTINEL=keep-me-123\n' > "$L2/deploy/.env"
rc=0; run_script "$L2" "$TMP/out2" || rc=$?
if [ "$rc" -ne 0 ]; then
  fail "2 does not overwrite an existing deploy/.env" "exit code $rc"
elif [ "$(cat "$L2/deploy/.env")" != "KINLORE_SENTINEL=keep-me-123" ]; then
  fail "2 does not overwrite an existing deploy/.env" "sentinel line was changed"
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

finish
