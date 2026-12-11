# Plans

Writing standard: ASD-STE100, about 80%.

This folder contains the work plans. `AGENTS.md` section 10 ("Plans" and "Plan branch") gives the rules.
Each plan has one branch with the same name: `plan/<plan file name without .md>`.

| Plan                                                                        | Scope                                        | Status      |
| --------------------------------------------------------------------------- | -------------------------------------------- | ----------- |
| [2026-12-11-m-1-day-1](2026-12-11-m-1-day-1.md)                             | M-1 day 1: SL-01, SL-02, SL-03, SL-35, SL-33 | In progress |
| [2026-12-11-codespaces-devcontainer](2026-12-11-codespaces-devcontainer.md) | Codespaces dev environment: CS-1 to CS-4     | Done        |

## Template

Copy this template to `docs/plans/YYYY-MM-DD-<short-title>.md`.

```markdown
# Plan: <title>

Status: proposed | approved | in progress | done. Branch: `plan/YYYY-MM-DD-<short-title>`. Writing standard: ASD-STE100, about 80%.

## 1. Goal

<One or two sentences. What is true when the plan is done?>

## 2. Scope

| Task | Deliverable | Roles | Branch |
| ---- | ----------- | ----- | ------ |

Out of scope: <items>.

## 3. Subtasks

One subtask takes 1 hour or less.

| ID  | Scope | Role | Depends on |
| --- | ----- | ---- | ---------- |

## 4. Waves

| Wave | Subtasks | Checkpoint | Status |
| ---- | -------- | ---------- | ------ |

## 5. Execution rules

## 6. Blockers and risks

| Item | Effect | Action |
| ---- | ------ | ------ |

## 7. Verification

## 8. Log

| Date | Change |
| ---- | ------ |
```
