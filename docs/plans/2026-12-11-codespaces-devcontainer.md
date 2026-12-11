# Plan: GitHub Codespaces development environment

Status: done. Writing standard: ASD-STE100, about 80%.

## 1. Goal

A contributor with write access opens a Codespace and runs the full stack with no manual setup.
Claude Code and Orca can work in the same Codespace, in the browser or through SSH.

## 2. Scope

| Task | Deliverable                                                                       | Roles                                | Branch             |
| ---- | --------------------------------------------------------------------------------- | ------------------------------------ | ------------------ |
| CS-1 | `.devcontainer/devcontainer.json` with tools, ports, `containerEnv` and `secrets` | Test author, implementer, reviewer   | `chore/codespaces` |
| CS-2 | Bootstrap script and the environment file flow                                    | Test author, implementer, reviewer   | `chore/codespaces` |
| CS-3 | Documentation: `docs/codespaces.md` and links from the `README` and `AGENTS.md`   | Implementer, reviewer (`ste-review`) | `docs/codespaces`  |
| CS-4 | Verification in a real Codespace, and the Orca connection path                    | Maintainer, reviewer                 | `chore/codespaces` |

Out of scope: production deployment, `apps/core` (milestone M0), a prebuild pipeline, Codespaces for forks.

## 3. Subtasks

One subtask takes 1 hour or less.

| ID    | Scope                                                                                                                                     | Role                | Depends on   |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------ |
| CS-01 | Read the Orca documentation. Record whether Orca connects by SSH or through a server in the Codespace.                                    | Implementer         | None         |
| CS-02 | Write a check script `scripts/check-devcontainer.sh`. It validates the JSON, the required keys and the secret names.                      | Test author         | None         |
| CS-03 | Write `devcontainer.json`: Node 26, Python 3.13, uv, docker-in-docker, forwarded ports, `containerEnv`, `secrets` and VS Code extensions. | Implementer         | CS-02        |
| CS-04 | Write a test for the bootstrap script. It must run twice with the same result and must not overwrite an existing `deploy/.env`.           | Test author         | CS-03        |
| CS-05 | Write `scripts/codespaces-bootstrap.sh`: create `deploy/.env` from the example, `pnpm install`, `uv sync`, `graphify`, Claude Code CLI.   | Implementer         | CS-04        |
| CS-06 | Write `docs/codespaces.md`: secrets, ports, Claude Code (browser and SSH), Orca, cost and machine size.                                   | Implementer         | CS-01, CS-05 |
| CS-07 | Update `AGENTS.md` section 4 (commands), `README.md` (quick start) and `docs/plans/README.md`.                                            | Implementer         | CS-06        |
| CS-08 | Review the diff against the acceptance criteria and the writing rules.                                                                    | Acceptance reviewer | CS-07        |
| CS-09 | Create a Codespace. Run `pnpm dev`, the compose stack and the checks. Record the result in the log. Status: done.                         | Maintainer          | CS-08        |

## 4. Waves

| Wave | Subtasks     | Checkpoint                                                                       | Status |
| ---- | ------------ | -------------------------------------------------------------------------------- | ------ |
| 1    | CS-01, CS-02 | Orca path known. Check script fails for the right reason.                        | Done   |
| 2    | CS-03, CS-04 | `devcontainer.json` passes the check. Bootstrap test fails for the right reason. | Done   |
| 3    | CS-05, CS-06 | Bootstrap test passes. Documentation draft complete.                             | Done   |
| 4    | CS-07, CS-08 | Reviewer verdict `ACCEPT`.                                                       | Done   |
| 5    | CS-09        | Stack runs in a real Codespace.                                                  | Done   |

## 5. Execution rules

1. Follow the task workflow in `AGENTS.md` section 10. Start each role in a new subagent.
2. Stop after each wave. Report the result. Wait for approval.
3. Secrets rules:
   - Use Codespaces secrets only for development keys with a spending limit.
   - Never write a key in a file. Never commit `deploy/.env`.
   - The `secrets` key in `devcontainer.json` lists names only.
4. Put non-secret values in `containerEnv` or in `deploy/.env.example`.
5. Run `graphify update .` after each wave.

## 6. Blockers and risks

| Item                                                     | Effect                                          | Action                                                                     |
| -------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------- |
| Codespaces has no variables, only secrets                | A maintainer cannot read a stored value.        | Document it. Keep the names in `secrets` and the rest in the example file. |
| A collaborator can print a secret                        | A leaked key.                                   | Use development keys with a spending limit. Rotate on role change.         |
| Orca SSH support is unknown                              | The Orca path in CS-06 can be wrong.            | Do CS-01 first. Write only what the documentation confirms.                |
| Node 26 or pnpm 12 missing in the dev container features | Setup fails.                                    | Install with `corepack` or `nvm` in the bootstrap script.                  |
| Small machine type                                       | Postgres, `apps/ai` and Vite run out of memory. | Document 4 cores and 8 GB as the minimum.                                  |
| Free Codespaces hours are limited                        | The environment stops during work.              | Document how to stop the Codespace.                                        |
| Docker-in-docker and pgvector image size                 | Slow first start.                               | Measure in CS-09. Consider a prebuild in a later plan.                     |

## 7. Verification

| Check                                   | Command or action                                                  |
| --------------------------------------- | ------------------------------------------------------------------ |
| Dev container file is valid             | `scripts/check-devcontainer.sh`                                    |
| Bootstrap is repeatable                 | Run the bootstrap test twice.                                      |
| TypeScript and Python checks pass       | Commands in `AGENTS.md` section 4.                                 |
| Stack starts                            | `docker compose -f deploy/compose.yaml up --build` in a Codespace. |
| Ports are reachable                     | Open the forwarded web port in the browser.                        |
| Claude Code works                       | Run `claude` in the browser terminal and over `gh codespace ssh`.  |
| No secret in the repository             | Search the diff for keys. Confirm `deploy/.env` is not tracked.    |
| Documentation follows the writing rules | Run the `ste-review` skill.                                        |

## 8. Log

| Date       | Change                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-11 | Plan written. Status: proposed.                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-11 | Maintainer approved the plan. Status: approved.                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-11 | Wave 1 done. CS-02: test commit 17cc380. CS-01: Orca needs `orca-ide serve` in the Codespace and an SSH port forward (6768). Native SSH setup is unconfirmed. Waiting for approval of wave 2.                                                                                                                                                                                                                                           |
| 2026-12-11 | Wave 2 done. Tests: c852562 (sshd check), 57402c2 (bootstrap test). Code: 0fc9aea (devcontainer.json). Open: Node 26 feature support and community uv feature are unverified until CS-09. Waiting for approval of wave 3.                                                                                                                                                                                                               |
| 2026-12-11 | Wave 3 done. CS-05: 2c3661c (bootstrap script, 5 of 5 tests). CS-06: b843f98 (docs/codespaces.md). Open: bootstrap exits 0 when an install fails; STE estimate about 85%, to be checked in CS-08. Waiting for approval of wave 4.                                                                                                                                                                                                       |
| 2026-12-11 | Wave 4 done. CS-07: 9f4f6ef (exec bit), 02fd03d (AGENTS.md and README links). CS-08 verdict: ACCEPT. Open: chat model defaults use OpenAI but no OPENAI_API_KEY secret; STE tightening in docs/codespaces.md; README quick start has 6 commands. Waiting for approval of wave 5.                                                                                                                                                        |
| 2026-12-11 | Correction after the wave 4 review. Test: c2d2524. Code: 1eb5ac9 (provider key secrets), 7714199 (docs). Second review: ACCEPT. Waiting for approval of wave 5 (CS-09, needs the branch on GitHub).                                                                                                                                                                                                                                     |
| 2026-12-11 | Wave 5 done. CS-09: the Codespace built with Node 26, Python 3.13 and uv. `scripts/check-devcontainer.sh` passed 10 of 10. The first compose start failed: the database passwords in `deploy/.env` were empty. Fix: dca1e6e (test), d08f731 (bootstrap generates the passwords). After the fix, the full stack ran. Port 5173 confirmed. Docs: e174d4d. Not verified: the Orca steps and the Claude account login method. Status: done. |
