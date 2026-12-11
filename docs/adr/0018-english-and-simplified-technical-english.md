# ADR-0018: English only, with Simplified Technical English for documentation

Status: Accepted (2026-12-11)

## Context

The readers of the repository include non-native English speakers, people who scan quickly and AI agents. AI agents follow written rules literally. Ambiguous text gives wrong implementations. The maintainer is a Portuguese speaker, and the UI supports three languages.

## Decision

1. All repository artifacts are in English: documentation, specifications, ADRs, code comments, names, commit messages and pull request descriptions. UI translation files are the only exception. Their keys stay in English.
2. Documentation follows ASD-STE100 Simplified Technical English at about 80% compliance. The mandatory rules and the permitted exceptions are in `AGENTS.md` section 9.
3. The `ste-review` skill checks documentation changes. The glossary in `AGENTS.md` section 8 defines one term for each concept.
4. Commits carry only the DCO sign-off of the human author. They carry no attribution lines for AI tools.

## Consequences

- Short, unambiguous rules that agents and people apply the same way.
- Writing takes more care. The `ste-review` skill reduces this cost.
- The compliance level is an estimate, not a certified score.

## Alternatives considered

- Free-style English: more ambiguity, more rework by agents.
- Full STE (100%): too rigid for explanatory text such as ADR context sections.
- Mixed languages: harder for contributors and for agents.
