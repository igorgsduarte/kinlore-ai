---
name: write-postmortem
description: Draft a blameless postmortem for a resolved SEV1 or SEV2 incident from the incident channel export and the incident record. Use when a user asks to write up an incident, prepare a postmortem, or build an incident timeline.
license: AGPL-3.0
metadata:
  owner: ledger-team
  version: "1.2"
---

# Write a postmortem

This skill turns the raw material of an incident into a first draft of a postmortem that follows the team template. A person always edits and finalizes the draft. Do not mark it as final.

## Inputs to collect

Ask the user for anything that is missing:

1. The incident ID (for example `INC-0457`) and the severity.
2. The export of the incident channel (`#inc-YYYYMMDD-short-name`).
3. The scribe's timeline from the incident record, if it exists.
4. Links to the alerts, dashboards and deploys that the channel mentions.

## Steps

1. **Build the timeline first.** Read the channel export from top to bottom. Extract every event that is a signal (an alert, a merchant report), a decision, an action or a change in impact. Format each line as described in `timeline-format.md`. Convert all times to UTC.
2. **Find the four timestamps.** Start of impact, detection, mitigation and resolution. The start of impact is often earlier than the first alert; look for it in the graphs that people linked. Compute time to detect and time to mitigate.
3. **Write the summary last.** After the timeline and the causes are clear, write two or three sentences that a reader can understand without the rest of the page.
4. **Separate cause from contributing factors.** State the technical trigger in one paragraph. List contributing factors separately: missing alerts, unclear runbooks, risky defaults, timing (for example month-end settlement).
5. **Keep it blameless.** Replace every sentence that names a person as a cause. Describe the action and the context instead. Check the wording with `blameless-phrases.md`.
6. **Propose action items.** For each contributing factor, propose at most one action, with a type (Prevent, Detect, Mitigate, Process). Leave the owner and the due date empty for the team to fill in.
7. **Mark gaps.** When the sources do not answer a question, write `TODO:` and the question. Do not invent facts, amounts or merchant counts.

## Output

Return Markdown with the sections of the team postmortem template: Summary, Incident data, Timeline, Root cause and contributing factors, What went well, What went badly, Where we got lucky, Action items. The status is **draft**.
