# ADR-0017: Test-first workflow with separate agent roles

Status: Accepted (2026-12-11)

## Context

AI coding agents write most of the code of Kinlore. An agent that writes both the code and its tests can write tests that confirm its own mistakes. An agent that reviews its own work in the same session shares the same blind spots. The project needs a workflow that makes tests an independent check and that verifies each task against what was asked, not against what was built.

## Decision

Each task uses three roles. Each role runs in a separate agent session.

1. **Test author** writes failing tests from the task description and the acceptance criteria. The tests fail because the behavior is missing. Commit type `test`.
2. **Implementer** writes the code that makes the tests pass. The implementer never creates or changes tests, fixtures, snapshots or evaluation data.
3. **Acceptance reviewer** starts with no context from the other sessions. It checks the commit order, the test-file separation, the checks, and each acceptance criterion. It gives `ACCEPT` or `REJECT` and does not change code.

The rules are in `AGENTS.md` section 10. In Claude Code, the roles are subagents in `.claude/agents/`. Spikes and documentation-only changes do not use the three roles.

## Consequences

- Tests describe the requirement, not the implementation.
- The separation is mechanically verifiable: `git diff <test-commit>..HEAD --stat` must show no test files.
- More agent sessions per task. The backlog sizes include this cost.
- A wrong test stops the implementer. A new test-author session corrects it. This is slower but visible.

## Alternatives considered

- One agent writes code and tests, a second agent reviews: tests can still confirm the mistakes of the implementer.
- Human review only: does not scale to the planned pace.
- No tests first (tests after code): tests tend to follow the code that exists.
