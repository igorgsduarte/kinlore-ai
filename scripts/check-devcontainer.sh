#!/usr/bin/env bash
# Validate .devcontainer/devcontainer.json. No network. Plain JSON only (no comments).
# Usage: scripts/check-devcontainer.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG="$ROOT/.devcontainer/devcontainer.json"

if command -v node >/dev/null 2>&1; then
  RUNNER=node
elif command -v python3 >/dev/null 2>&1; then
  RUNNER=python3
else
  echo "FAIL  setup: neither node nor python3 is on PATH"
  exit 2
fi

pass_count=0
fail_count=0

report() { # report <name> <status> <message>
  if [ "$2" = "0" ]; then
    echo "PASS  $1"
    pass_count=$((pass_count + 1))
  else
    echo "FAIL  $1: $3"
    fail_count=$((fail_count + 1))
  fi
}

# run_js <js-body>: the body can use the parsed object "c" and must throw on failure.
run_js() {
  local body="$1"
  if [ "$RUNNER" = node ]; then
    node -e '
      const fs = require("fs");
      const c = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
      const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
      const need = (ok, msg) => { if (!ok) throw new Error(msg); };
      '"$body"'
    ' "$CONFIG" 2>&1
  else
    echo "python3 runner is not supported for this check; install node" >&2
    return 1
  fi
}

check() { # check <name> <js-body>
  local out rc=0
  out="$(run_js "$2")" || rc=$?
  out="$(printf '%s' "$out" | grep -E '^Error: ' | head -n 1 | sed 's/^Error: //' || true)"
  report "$1" "$rc" "${out:-check failed}"
}

# 1. File exists and parses as JSON.
if [ ! -f "$CONFIG" ]; then
  report "1 devcontainer.json exists and parses as JSON" 1 ".devcontainer/devcontainer.json does not exist"
  echo "FAIL  2-7: skipped, no configuration file"
  fail_count=$((fail_count + 6))
  CONFIG_OK=0
elif ! node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' "$CONFIG" >/dev/null 2>&1; then
  report "1 devcontainer.json exists and parses as JSON" 1 "file is not plain JSON (comments are not allowed)"
  echo "FAIL  2-7: skipped, configuration is not valid JSON"
  fail_count=$((fail_count + 6))
  CONFIG_OK=0
else
  report "1 devcontainer.json exists and parses as JSON" 0 ""
  CONFIG_OK=1
fi

if [ "$CONFIG_OK" = 1 ]; then
  # 2. Features.
  check "2 features include node 26, python 3.13, uv and docker-in-docker" '
    need(isObj(c.features), "features is missing or not an object");
    const find = (re) => Object.entries(c.features).find(([k]) => re.test(k));
    const ver = (e) => String((e[1] && e[1].version) ?? "");
    const node = find(/\/node(:|$)/); need(node, "node feature is missing");
    need(/^26(\.|$)/.test(ver(node)), "node feature version must be 26, got \"" + ver(node) + "\"");
    const py = find(/\/python(:|$)/); need(py, "python feature is missing");
    need(/^3\.13(\.|$)/.test(ver(py)), "python feature version must be 3.13, got \"" + ver(py) + "\"");
    need(find(/(^|\/)uv(:|$)/), "uv feature is missing");
    need(find(/docker-in-docker/), "docker-in-docker feature is missing");
  '

  # 3. forwardPorts.
  check "3 forwardPorts is a non-empty array of integers" '
    need(Array.isArray(c.forwardPorts) && c.forwardPorts.length > 0, "forwardPorts must be a non-empty array");
    need(c.forwardPorts.every(Number.isInteger), "forwardPorts must contain only integers");
  '

  # 4. containerEnv has no secret-like names.
  check "4 containerEnv exists and has no KEY/TOKEN/SECRET/PASSWORD names" '
    need(isObj(c.containerEnv), "containerEnv is missing or not an object");
    const bad = Object.keys(c.containerEnv).filter((k) => /KEY|TOKEN|SECRET|PASSWORD/i.test(k));
    need(bad.length === 0, "secret-like names in containerEnv: " + bad.join(", "));
  '

  # 5. secrets.
  check "5 secrets names are KINLORE_* or a provider API key and have a description" '
    need(isObj(c.secrets), "secrets is missing or not an object");
    const allowed = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GOOGLE_API_KEY", "XAI_API_KEY"];
    for (const [k, v] of Object.entries(c.secrets)) {
      need(k.startsWith("KINLORE_") || allowed.includes(k), "secret name not allowed: " + k);
      need(isObj(v) && typeof v.description === "string" && v.description.trim() !== "", "secret has no description: " + k);
    }
  '

  # 6. postCreateCommand.
  check "6 postCreateCommand references scripts/codespaces-bootstrap.sh" '
    need(c.postCreateCommand !== undefined && c.postCreateCommand !== null, "postCreateCommand is not set");
    need(JSON.stringify(c.postCreateCommand).includes("scripts/codespaces-bootstrap.sh"), "postCreateCommand does not reference scripts/codespaces-bootstrap.sh");
  '

  # 7. Extensions.
  check "7 VS Code extensions include python, ruff, prisma and eslint" '
    const ext = c.customizations && c.customizations.vscode && c.customizations.vscode.extensions;
    need(Array.isArray(ext), "customizations.vscode.extensions is missing or not an array");
    const have = ext.map((e) => String(e).toLowerCase());
    const miss = ["ms-python.python", "charliermarsh.ruff", "Prisma.prisma", "dbaeumer.vscode-eslint"].filter((e) => !have.includes(e.toLowerCase()));
    need(miss.length === 0, "missing extensions: " + miss.join(", "));
  '
fi

# 8. deploy/.env is not tracked by git.
if (cd "$ROOT" && git ls-files --error-unmatch deploy/.env >/dev/null 2>&1); then
  report "8 deploy/.env is not tracked by git" 1 "deploy/.env is tracked by git"
else
  report "8 deploy/.env is not tracked by git" 0 ""
fi

# 9. The sshd feature is present (gh codespace ssh needs it).
if [ "$CONFIG_OK" = 1 ]; then
  check "9 features include the sshd feature" '
    need(isObj(c.features), "features is missing or not an object");
    need(Object.keys(c.features).some((k) => /devcontainers\/features\/sshd/.test(k)), "sshd feature is missing (gh codespace ssh needs it)");
  '
else
  report "9 features include the sshd feature" 1 "no valid configuration file to check"
fi

# 10. The OpenAI key secret exists (deploy/.env.example defaults to an OpenAI chat model).
if [ "$CONFIG_OK" = 1 ]; then
  check "10 secrets include OPENAI_API_KEY (default chat model is OpenAI)" '
    need(isObj(c.secrets), "secrets is missing or not an object");
    need(Object.keys(c.secrets).includes("OPENAI_API_KEY"), "secret OPENAI_API_KEY is missing (the default chat model in deploy/.env.example is an OpenAI model)");
  '
else
  report "10 secrets include OPENAI_API_KEY (default chat model is OpenAI)" 1 "no valid configuration file to check"
fi

echo "----"
echo "Summary: $pass_count passed, $fail_count failed"
[ "$fail_count" -eq 0 ]
