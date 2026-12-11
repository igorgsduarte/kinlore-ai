---
title: Postmortem template
description: The blameless postmortem template for SEV1 and SEV2 incidents, with instructions for each section.
tags: [postmortem, incidents, template]
---

# Postmortem template

Copy this template into a new page in the incident tracker. Replace the instructions in italics. A postmortem is due within 5 business days of the resolution of a SEV1 or SEV2 incident. The incident commander owns it but does not need to write it alone.

**Blameless means:** we describe what people did and why it made sense to them at the time. We do not name people as causes. "The deploy was started during the freeze" is fine. "Alex broke the freeze" is not.

---

## Summary

_Two or three sentences. What happened, how long it lasted, and the impact on merchants. Someone who reads only this paragraph must understand the incident._

## Incident data

| Field              | Value                                                            |
| ------------------ | ---------------------------------------------------------------- |
| Incident ID        | _INC-0000_                                                       |
| Severity           | _SEV1 or SEV2_                                                   |
| Start (UTC)        | _When the impact started, not when we noticed_                   |
| Detected (UTC)     | _When the first alert or report arrived_                         |
| Mitigated (UTC)    | _When the impact stopped_                                        |
| Resolved (UTC)     | _When the incident was closed_                                   |
| Time to detect     | _Detected minus start_                                           |
| Time to mitigate   | _Mitigated minus detected_                                       |
| Merchants affected | _Number, and region_                                             |
| Money impact       | _Wrong or delayed amounts, with currency. Write "none" if none._ |
| Incident commander | _Handle_                                                         |

## Timeline

_All times in UTC. Include the first signal, each decision, each mitigation attempt and the resolution. Copy from the scribe's notes. Keep each line short._

- _09:12 — first alert `ledger-api 5xx rate above 2%` fires._
- _09:14 — on-call acknowledges._

## Root cause and contributing factors

_Explain the technical cause. Then list the contributing factors: conditions that made the incident possible, longer or harder to detect. Most incidents have several. Ask "why?" until you reach something we can change in a process or a system._

## What went well

_Things that reduced the impact: an alert that fired early, a runbook that worked, a fast rollback._

## What went badly

_Things that increased the impact or slowed us down._

## Where we got lucky

_Things that limited the impact by chance. These are hidden risks._

## Action items

| Action                             | Type     | Owner     | Ticket     | Due date     |
| ---------------------------------- | -------- | --------- | ---------- | ------------ |
| _Add an alert on payout queue age_ | _Detect_ | _@handle_ | _LED-0000_ | _YYYY-MM-DD_ |

_Types: Prevent, Detect, Mitigate, Process. Each action item needs an owner and a ticket with the label `incident-followup`. Prefer a few actions that will be done over a long list that will not._

---

## Review

The postmortem is reviewed in the weekly reliability review, on Thursday at 15:00 UTC. The author presents it in 10 minutes. After the review, the status changes from **draft** to **final**, and the summary is shared in `#ledger-eng`.
