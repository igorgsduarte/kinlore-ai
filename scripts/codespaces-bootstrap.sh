#!/usr/bin/env bash
# Bootstrap the Kinlore development environment in a Codespace or a dev container.
# Each step is idempotent. A failed step prints a warning. The script continues.
# Set KINLORE_BOOTSTRAP_SKIP_INSTALL=1 to skip every install step.
# The script never prints the value of an environment variable.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

status() { echo "[bootstrap] $1"; }
warn() { echo "[bootstrap] WARNING: $1" >&2; }
have() { command -v "$1" > /dev/null 2>&1; }

# random_value: print one random token of 32 characters from [A-Za-z0-9+/_-].
random_value() {
  local v=""
  if have openssl; then
    v="$(openssl rand -base64 48 | tr -d '
=' | head -c 32)" || v=""
  fi
  if [ "${#v}" -lt 24 ]; then
    v="$(LC_ALL=C tr -dc 'A-Za-z0-9+/_-' < /dev/urandom | head -c 32)" || v=""
  fi
  if [ "${#v}" -lt 24 ]; then
    return 1
  fi
  printf '%s' "$v"
}

# fill_generated_secrets <file>: give each empty PASSWORD and SESSION_SECRET variable its own
# random value. Other lines stay unchanged. The script never prints a value.
fill_generated_secrets() {
  local file="$1" tmp line name value
  tmp="$(mktemp)"
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$''}"
    case "$line" in
      *=)
        name="${line%=}"
        case "$name" in
          *[!A-Za-z0-9_]* | "") ;;
          *PASSWORD* | *SESSION_SECRET*)
            if value="$(random_value)"; then
              line="$name=$value"
              status "generated a random value for $name"
            else
              warn "could not generate a random value for $name"
            fi
            ;;
        esac
        ;;
    esac
    printf '%s
' "$line" >> "$tmp"
  done < "$file"
  cat "$tmp" > "$file"
  rm -f "$tmp"
}

# 1. Environment file. Never overwrite an existing file.
if [ -f deploy/.env ]; then
  status "deploy/.env exists: left unchanged"
elif [ -f deploy/.env.example ]; then
  cp deploy/.env.example deploy/.env
  status "deploy/.env created from deploy/.env.example"
  fill_generated_secrets deploy/.env
else
  warn "deploy/.env.example is missing: deploy/.env not created"
fi

if [ "${KINLORE_BOOTSTRAP_SKIP_INSTALL:-}" = "1" ]; then
  status "KINLORE_BOOTSTRAP_SKIP_INSTALL=1: install steps skipped"
  exit 0
fi

# 2. TypeScript dependencies.
install_node() {
  if [ ! -f package.json ]; then
    status "pnpm install: skipped (no package.json yet)"
    return 0
  fi
  if ! have node; then
    warn "node is not on PATH: pnpm install skipped (AGENTS.md needs Node.js 26 LTS)"
    return 0
  fi
  if ! have corepack; then
    warn "corepack is not on PATH: pnpm install skipped"
    return 0
  fi
  corepack enable || { warn "corepack enable failed"; return 0; }
  local pm
  pm="$(sed -n 's/.*"packageManager"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' package.json | head -n 1)"
  if [ -n "$pm" ]; then
    corepack prepare "$pm" --activate || warn "corepack prepare $pm failed"
  fi
  if ! have pnpm; then
    warn "pnpm is not available: pnpm install skipped"
    return 0
  fi
  if pnpm install; then
    status "pnpm install: done"
  else
    warn "pnpm install failed"
  fi
}

# 3. Python dependencies.
install_python() {
  if [ ! -f apps/ai/pyproject.toml ]; then
    status "uv sync: skipped (no apps/ai/pyproject.toml yet)"
    return 0
  fi
  if ! have uv; then
    warn "uv is not on PATH: uv sync skipped"
    return 0
  fi
  if uv sync --directory apps/ai; then
    status "uv sync: done"
  else
    warn "uv sync failed"
  fi
}

# 4. graphify.
install_graphify() {
  if have graphify; then
    status "graphify: already installed"
  elif have uv; then
    if uv tool install graphifyy; then
      status "graphify: installed"
    else
      warn "uv tool install graphifyy failed"
    fi
  else
    warn "uv is not on PATH: graphify not installed"
  fi
}

# 5. Claude Code CLI.
install_claude() {
  if have claude; then
    status "claude: already installed"
  elif have npm; then
    if npm install -g @anthropic-ai/claude-code; then
      status "claude: installed"
    else
      warn "npm install of @anthropic-ai/claude-code failed"
    fi
  else
    warn "npm is not on PATH: Claude Code CLI not installed"
  fi
}

install_node
install_python
install_graphify
install_claude
status "done"
