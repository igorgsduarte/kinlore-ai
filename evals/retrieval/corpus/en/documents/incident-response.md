---
title: Incident response process
description: Severity levels, roles and communication rules for production incidents on the Ledger platform.
tags: [incidents, sre, process]
---

# Incident response process

An incident is any unplanned event that degrades the Ledger platform for merchants or internal users. When in doubt, declare an incident. Declaring an incident that turns out to be minor costs a few minutes. Not declaring one that turns out to be major costs much more.

## Severity levels

| Severity | Definition                                                                          | Examples                                                           | Response                                               |
| -------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------ |
| SEV1     | Money is moved incorrectly, or the platform is down for more than 10% of merchants. | Double postings; `quill-gateway` returns 503 for all traffic.      | Page immediately, 24/7. Status page within 15 minutes. |
| SEV2     | A core feature is degraded for many merchants, but money is correct.                | Payouts delayed by more than 2 hours; p99 latency above 3 seconds. | Page immediately, 24/7.                                |
| SEV3     | A non-core feature is broken, or a core feature is degraded for a few merchants.    | CSV export fails; one region slow.                                 | Business hours. Ticket within 1 hour.                  |
| SEV4     | Cosmetic issue or internal tooling problem with a workaround.                       | Wrong label in the dashboard; flaky admin page.                    | Normal backlog.                                        |

The severity can change during the incident. Raise it as soon as the impact grows. Lower it only when the incident commander agrees.

## How to declare an incident

Anyone can declare an incident. In Slack, run:

```text
/incident declare sev2 "Payout batch for EU merchants did not start"
```

The bot then:

1. Creates a channel named `#inc-YYYYMMDD-short-name`, for example `#inc-20261204-eu-payouts`.
2. Pages the on-call engineer for the affected service through Siren.
3. Creates an incident record in the tracker with a unique ID like `INC-0457`.
4. Posts a link in `#incidents`.

## Roles

Every SEV1 and SEV2 incident has these roles. One person can hold more than one role in a SEV2, but never in a SEV1.

**Incident commander (IC).** Owns the incident until it is resolved. Makes decisions, assigns work, and decides when to escalate. The IC does not debug. The first on-call engineer is the IC until they hand over to someone else. Hand over by writing "I am handing IC to @name" in the channel and waiting for confirmation.

**Operations lead.** Investigates and mitigates. Runs commands, reads logs, deploys fixes or rollbacks. Reports to the IC.

**Communications lead.** Writes all updates for the status page and for internal stakeholders. Nobody else posts on the status page.

**Scribe.** Keeps the timeline in the incident record: what happened, when, and who decided what. The scribe can be the communications lead in a SEV2.

## Communication cadence

| Severity | Internal update in `#incidents` | Status page update       |
| -------- | ------------------------------- | ------------------------ |
| SEV1     | Every 30 minutes                | Every 30 minutes         |
| SEV2     | Every 60 minutes                | Only if merchants notice |
| SEV3     | At start and at resolution      | No                       |

Each update states: the current impact, what we know, what we are doing, and when the next update will come. Do not guess a time to resolution. Say "next update at 14:30 UTC" instead.

## Escalation

- If the on-call engineer does not acknowledge a page within **5 minutes**, Siren pages the secondary.
- If the secondary does not acknowledge within another 5 minutes, Siren pages the engineering manager on call.
- For SEV1, the IC also pages the head of engineering and the compliance officer, because incorrect money movement can have regulatory reporting duties within 24 hours.
- If an incident involves a third-party provider (for example the card network gateway), the IC opens a ticket with the provider and records the ticket number in the incident record.

## Mitigate first

The first goal is to stop the impact, not to find the root cause. Common mitigations, in order of preference:

1. Roll back the last deployment (see the deployment runbook).
2. Turn off the feature with its kill switch in Beacon (see the feature flag guide).
3. Scale out the affected service.
4. Fail over to the other region. Only the IC can approve a failover.

## Resolution and follow-up

An incident is **resolved** when the impact has stopped and the IC has watched the system for 30 minutes with no recurrence. The IC posts `/incident resolve` in the channel.

After resolution:

- SEV1 and SEV2 incidents need a written postmortem within **5 business days**. Use the postmortem template.
- SEV3 incidents need a short summary in the incident record. A postmortem is optional.
- Action items get tickets with the label `incident-followup` and an owner. The weekly reliability review checks their progress.
