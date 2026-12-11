# Develop in GitHub Codespaces

This guide shows how to run the Kinlore development environment in a GitHub Codespace.
The dev container is in `.devcontainer/devcontainer.json`.

## 1. Purpose and prerequisites

A Codespace gives you a ready development machine in the cloud.
It has Node.js, Python, uv and Docker.

| Item            | Requirement                                                  |
| --------------- | ------------------------------------------------------------ |
| Account         | A GitHub account with write access to the repository.        |
| Machine         | 4 cores and 8 GB of memory. The dev container requests this. |
| Free hours      | The free hours of GitHub are limited. Check your usage page. |
| Idle Codespaces | Stop the Codespace when you do not use it. See section 8.    |

## 2. Open a Codespace

1. Open the repository on GitHub.
2. Select **Code**, then **Codespaces**, then **Create codespace on main**.
3. Wait for the container build. The `postCreateCommand` then runs the bootstrap script.

The bootstrap script is `scripts/codespaces-bootstrap.sh`. It does these tasks:

- Creates `deploy/.env` from `deploy/.env.example`, if `deploy/.env` does not exist.
- Puts random values in the new `deploy/.env`: the three database passwords, the admin password and the session secret.
- Installs the TypeScript dependencies (`pnpm install`).
- Installs the Python dependencies (`uv sync`).
- Installs `graphify` and the Claude Code CLI.

The script never changes an existing `deploy/.env`. It never prints a generated value.
If you created `deploy/.env` by hand, give each empty password a value.
The compose stack does not start when a database password is empty.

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

| Port  | Service        | Notes             |
| ----- | -------------- | ----------------- |
| 5173  | Web app (Vite) | The Vite default. |
| 8000  | AI service     |                   |
| 5432  | Postgres       | Silent forward.   |
| 11434 | Ollama         | Optional profile. |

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

To use an API key, set the `ANTHROPIC_API_KEY` secret. Claude Code then uses the key instead of a login.

`claude.ai/code` is a separate cloud environment. It is not this Codespace.

### Log in with a Claude account

The login of `claude` uses an OAuth redirect to `localhost`.
In a Codespace, this `localhost` is your local computer, not the Codespace.
Thus the browser cannot reach the login callback.

Use one of these methods. This guide does not yet record which method works in a Codespace.

| Method                    | How                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------ |
| Paste the code            | Open the login URL in your browser. Copy the authorization code. Paste it into the Claude Code prompt. |
| Forward the callback port | Forward the callback port of the login URL from the Codespace. Then open the login URL.                |
| Use a long-lived token    | Run `claude setup-token` on your local computer. Store the token as a personal Codespaces secret.      |

For the secret name of the token, see the Claude Code documentation. `devcontainer.json` does not declare this secret.
The long-lived token is a credential. Do not commit it. Do not put it in `deploy/.env`.

## 7. Orca

Status: not yet verified in a Codespace. The first Codespace run (task CS-09) did not test these steps.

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

## 8. Stop the Codespace

Stop the Codespace when you do not use it. Use one of these methods:

| Method     | How                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------- |
| GitHub CLI | Run `gh codespace stop`. Select the Codespace.                                           |
| VS Code    | Open the Command Palette. Run **Codespaces: Stop Current Codespace**.                    |
| Website    | Open `github.com/codespaces`. Open the menu of the Codespace. Select **Stop codespace**. |

A stopped Codespace has no compute cost.
It still uses storage, and GitHub bills you for that storage.
To stop the storage cost, delete the Codespace.

Warning: a delete removes all changes that you did not push. Push your changes before you delete the Codespace.

## 9. Verification status

The first real Codespace run (task CS-09) verified these items:

- The Codespace builds. The dev container features accept Node.js 26, Python 3.13 and `uv`.
- `bash scripts/check-devcontainer.sh` passes 10 of 10 checks.
- The full stack runs with `docker compose -f deploy/compose.yaml up --build`.
- The web app uses port 5173.

The first start of the full stack failed, because the database passwords in `deploy/.env` were empty.
The bootstrap script now generates these passwords (see section 2).

### Known gaps

These items are not yet verified:

- The Orca steps in section 7.
- The method that logs in to Claude Code with a Claude account (see section 6).
