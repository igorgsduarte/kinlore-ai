---
name: ste-review
description: Write or review Kinlore English documentation in ASD-STE100 Simplified Technical English at about 80% compliance, using the Kinlore glossary. Use this skill whenever you write or edit any English documentation in this repository — README, AGENTS.md, CLAUDE.md, docs/*.md specs, ADRs, SKILL.md files, code comments, commit messages or pull request descriptions — and whenever the user asks to "review the docs", "simplify this text", "check STE" or "make this clearer".
---

# STE review for Kinlore

Kinlore documentation follows ASD-STE100 Simplified Technical English at about 80%.
The readers include non-native English speakers, reviewers who scan quickly, and AI agents.
STE removes ambiguity. Less ambiguity gives fewer wrong implementations.

## Rules to apply

### Mandatory (the 80%)

| # | Rule | Wrong | Correct |
|---|---|---|---|
| 1 | Maximum 20 words in an instruction sentence, 25 in a descriptive sentence. | (one long sentence with three clauses) | Split into two or three sentences. |
| 2 | Use the active voice. | "The migration is applied by the CI." | "The CI applies the migration." |
| 3 | Use the imperative for instructions. | "You should run the tests." | "Run the tests." |
| 4 | Write one instruction per sentence. | "Run the tests and update the graph." | "Run the tests. Update the graph." |
| 5 | Use one term for one meaning. Use the glossary in `AGENTS.md` section 8. | "knowledge item", "doc", "file" for the same thing | "document" |
| 6 | Do not use phrasal verbs when a simple verb exists. | "set up", "fire up", "figure out" | "configure", "start", "find" |
| 7 | Use articles ("the", "a") where English grammar needs them. | "Run migration." | "Run the migration." |
| 8 | Use simple tenses: present, simple past, simple future. | "will have been indexed" | "is indexed" |
| 9 | Use lists and tables for steps, conditions and comparisons. | a paragraph with five steps | a numbered list |
| 10 | Write a warning before the step it applies to. | step, then "note: this deletes data" | "Warning: this deletes data." then the step |
| 11 | Do not use "should", "could" or "may" for a requirement. Say what to do. | "The token should be rotated." | "Rotate the token." |
| 12 | Do not use vague words: "etc.", "various", "some", "simply", "just". | "and so on" | List the items, or say "for example". |

### Permitted exceptions (the other 20%)

- **Technical names and technical verbs** that are not in the STE dictionary: `embed`, `chunk`, `rerank`, `deploy`, `RLS`, `pgvector`, product names.
- **Explanatory sections** (ADR Context, README introduction, the "why" part of a skill) can use sentences up to about 30 words and a more natural style. Keep them clear.
- **Tool-generated text**, for example the graphify section in `CLAUDE.md`. Do not edit it.
- **Code, commands, quotations and API names**: keep them exactly as they are.

## Procedure

### When you write

1. Write the text with the mandatory rules.
2. Check each term against the glossary. If a new concept has no term, add it to the glossary in `AGENTS.md` first.
3. Read the text one time only for sentence length and voice.

### When you review

1. Read the full text one time. Do not change the meaning.
2. Find the violations. Group them by rule number.
3. Correct them. Keep code, commands and technical names unchanged.
4. Report the result with this template:

```markdown
### STE review: <file>

Estimated compliance: before ~NN%, after ~NN%

| Rule | Count | Example (before → after) |
|---|---|---|
| 1 Sentence length | 4 | "…" → "…" |
| 2 Active voice | 2 | "…" → "…" |

Kept as exceptions: <list with the reason>
Glossary changes: <none, or the terms added>
```

To estimate compliance, count the sentences that obey all mandatory rules and divide by the total number of sentences. This is an estimate, not a certified score. Say so if the user asks for a formal check.

## Language scope

These rules apply to English text only.
Specifications, code comments and commit messages are in English.
Conversation with the maintainer can be in Portuguese. UI translations (PT-BR, es-419) follow the i18n review process, not this skill.
