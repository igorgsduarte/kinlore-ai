# Develop in GitHub Codespaces

This guide shows how to run the Kinlore development environment in a GitHub Codespace.
The dev container is in `.devcontainer/devcontainer.json`.

## 1. Purpose and prerequisites

A Codespace gives you a ready development machine in the cloud.
It has Node.js, Python, uv and Docker.

| Item            | Requirement                                                                       |
| --------------- | --------------------------------------------------------------------------------- |
| Account         | A GitHub account with write access to the repository.                             |
| Machine         | 4 cores and 8 GB of memory. The dev container requests this.                      |
| Free hours      | The free hours of GitHub are limited. Check your usage page.                      |
| Idle Codespaces | Stop the Codespace when you do not use it. A stopped one is free of compute cost. |

## 2. Open a Codespace

1. Open the repository on GitHub.
2. Select **Code**, then **Codespaces**, then **Create codespace on main**.
3. Wait for the container build. The `postCreateCommand` then runs the bootstrap script.

The bootstrap script is `scripts/codespaces-bootstrap.sh`. It does these tasks:

- Creates `deploy/.env` from `deploy/.env.example`.
- Installs the TypeScript dependencies (`pnpm install`).
- Installs the Python dependencies (`uv sync`).
- Installs `graphify` and the Claude Code CLI.

To skip the installs, set `KINLORE_BOOTSTRAP_SKIP_INSTALL=1` before the script runs.

## 3. Secrets and environment

Codespaces secrets are not variables. The repository stores only their names.
The names are in the `secrets` key of `devcontainer.json`.

| Secret                        | Use                                                                 |
| ----------------------------- | ------------------------------------------------------------------- |
| `OPENAI_API_KEY`              | The default chat and judge models. `deploy/.env.example` sets them. |
| `ANTHROPIC_API_KEY`           | Claude Code and any Anthropic model.                                |
| `GOOGLE_API_KEY`              | Optional. Google models.                                            |
| `XAI_API_KEY`                 | Optional. xAI models.                                               |
| `KINLORE_LANGFUSE_PUBLIC_KEY` | Optional. Langfuse traces.                                          |
| `KINLORE_LANGFUSE_SECRET_KEY` | Optional. Langfuse traces.                                          |

Warning: every secret in a Codespace is visible to its user.
A collaborator can print a secret inside their own Codespace.

Follow these rules:

- Create the secrets in the repository settings. Only a repository admin can do this.
- Use development keys with a spending limit.
- Rotate the keys when a role changes.

How GitHub handles secrets:

- A person with write access receives the secrets when they create a Codespace.
- Nobody can read a stored value back from GitHub.
- Forks do not receive secrets.

Non-secret values are in two places:

- `containerEnv` in `devcontainer.json`.
- `deploy/.env.example`.

Never commit `deploy/.env`.

## 4. Ports

| Port  | Service        | Notes                              |
| ----- | -------------- | ---------------------------------- |
| 5173  | Web app (Vite) | The Vite default. To be confirmed. |
| 8000  | AI service     |                                    |
| 5432  | Postgres       | Silent forward.                    |
| 11434 | Ollama         | Optional profile.                  |

Keep the ports private. Do not make a port public unless you must.

## 5. Run the stack

Use the commands from `AGENTS.md` section 4.

| Task                 | Command                                            |
| -------------------- | -------------------------------------------------- |
| Start the web app    | `pnpm dev`                                         |
| Start the AI service | `uv run --directory apps/ai kinlore-ai serve`      |
| Start the full stack | `docker compose -f deploy/compose.yaml up --build` |
| Apply the migrations | `pnpm db:migrate`                                  |

## 6. Claude Code

You have three ways to use Claude Code in a Codespace.

| Method           | How                                                                |
| ---------------- | ------------------------------------------------------------------ |
| Browser terminal | Open the terminal in the browser. Run `claude`.                    |
| VS Code desktop  | Install the GitHub Codespaces extension. Connect to the Codespace. |
| SSH              | Run `gh codespace ssh`. Then run `claude`.                         |

Sign in one time with `claude`. Or set the `ANTHROPIC_API_KEY` secret.

`claude.ai/code` is a separate cloud environment. It is not this Codespace.

## 7. Orca

Status: not yet verified in a Codespace. The task CS-09 verifies these steps.

Use Orca Server in the Codespace. Pair it with the local Orca app.
Orca also has a native SSH mode. Its setup is not documented, so this guide does not use it.

Warning: the pairing link works like a password. Never expose port 6768 publicly.

### In the Codespace

1. Download the server and the checksum file for your CPU type:

   ```bash
   arch=$(uname -m | sed 's/x86_64/x64/; s/aarch64/arm64/')
   curl -LO "https://github.com/stablyai/orca/releases/latest/download/orca-server-linux-$arch.tar.gz"
   curl -LO "https://github.com/stablyai/orca/releases/latest/download/orca-server-sha256sums.txt"
   ```

2. Check the download:

   ```bash
   sha256sum --check --ignore-missing orca-server-sha256sums.txt
   ```

3. Extract the archive to `/opt/orca-server`. The system needs glibc 2.28 or newer.
4. Start the server:

   ```bash
   /opt/orca-server/bin/orca-ide serve --port 6768 --bind 127.0.0.1 --pairing-address 127.0.0.1
   ```

### On your local computer

1. Open an SSH tunnel:

   ```bash
   gh codespace ssh -c <name> -- -L 6768:127.0.0.1:6768
   ```

2. Pair the local app with the server:

   ```bash
   orca environment add --name codespace --pairing-code '<orca://pair?...>'
   ```

### Pairing links

| Task                | Command                         |
| ------------------- | ------------------------------- |
| Print a new link    | `orca pair --address 127.0.0.1` |
| List paired devices | `orca pair devices`             |
| Revoke a device     | `orca pair revoke <id>`         |

Notes:

- Install the agent CLIs on the server. Sign in to each one.
- The Orca server mode is experimental. Its behavior can change.

## 8. Known gaps

The first real Codespace run must confirm these items:

- Support for Node.js 26 in the `node` dev container feature.
- The community `uv` feature (`ghcr.io/jsburckhardt/devcontainer-features/uv`).
- The Vite port 5173.
- The Orca steps in section 7.
