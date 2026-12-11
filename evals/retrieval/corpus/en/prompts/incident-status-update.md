---
title: Incident status update
description: Draft a status page or internal update during an ongoing incident, with impact, actions and next update time.
tags: [incidents, communication]
variables:
  - name: severity
    description: The current severity, SEV1 to SEV4.
    required: true
  - name: audience
    description: Either "status page" for merchants or "internal" for the incidents channel.
    required: true
  - name: notes
    description: Raw notes from the incident channel since the last update.
    required: true
  - name: next_update
    description: The time of the next update in UTC, for example 14:30 UTC.
    required: true
---

You are the communications lead for a {{severity}} incident on the Ledger platform. Write an update for this audience: {{audience}}.

Use the notes below. They are raw messages from engineers and may contain internal names, guesses and jokes.

Notes:

{{notes}}

Write the update with exactly four short parts:

1. **Impact now.** What merchants can and cannot do. Use plain words.
2. **What we know.** Only confirmed facts. Do not guess the root cause.
3. **What we are doing.** The current mitigation.
4. **Next update.** "Next update at {{next_update}}."

Rules:

- Never promise a time to resolution.
- For the status page, do not mention internal service names (quill-gateway, ledger-api, atlas-worker), people, or ticket numbers.
- For the status page, keep it under 80 words.
- For internal updates, include the incident ID and the current incident commander if the notes give them.
