---
title: On-call handbook
description: Rotation schedule, paging rules, handover and compensation for Ledger team on-call engineers.
tags: [on-call, sre, siren]
---

# On-call handbook

Every engineer on the Ledger team joins the on-call rotation after their first three months. This handbook explains how the rotation works and what we expect from you while you are on call.

## The rotation

- Each rotation lasts **one week**. It starts and ends on **Tuesday at 10:00 UTC**. We chose Tuesday so that a handover never happens on a Monday after a weekend of pages.
- Each week has a **primary** and a **secondary**. The secondary is the primary of the previous week, so they have fresh context.
- The schedule lives in Siren, our paging tool. Siren publishes it as a calendar feed you can add to your own calendar.
- A typical engineer is primary about once every seven weeks.

### Swapping shifts

You can swap a shift with anyone on the rotation. Use "Request override" in Siren, and get the other person to accept it. Do not swap by private agreement only: Siren must know who to page.

## Expectations

While you are primary:

1. Acknowledge every page within **5 minutes**. If you do not, Siren escalates to the secondary.
2. Be able to open your laptop and connect to the VPN within **15 minutes**. Take your laptop and a mobile hotspot when you go out.
3. Do not drink alcohol or take medication that affects your judgment.
4. Triage every alert: decide whether it is an incident. If it is, declare it (see the incident response process).
5. During business hours, the primary also handles the `#ledger-help` channel and the alert backlog.

The secondary does not need to stay near a laptop but must answer a phone call within 15 minutes.

## Alert types

| Alert priority | Delivery                                    | Expected action                         |
| -------------- | ------------------------------------------- | --------------------------------------- |
| P1             | Phone call and push, 24/7                   | Acknowledge in 5 minutes. Start triage. |
| P2             | Push, 24/7                                  | Acknowledge in 15 minutes.              |
| P3             | Slack `#ledger-alerts`, business hours only | Look at it the same day.                |

If an alert pages you at night and it did not need action, tag it as `noisy` in Siren. The weekly reliability review removes or tunes noisy alerts. Our goal is fewer than **two night pages per week**.

## Handover

At the end of the rotation, the outgoing primary writes a handover note in the `#ledger-oncall` channel. Use this structure:

```text
Handover week 49 (@outgoing -> @incoming)
- Pages: 6 (2 at night). Noisy: 1 (disk alert on atlas-worker-7, ticket LED-1520)
- Open incidents: none
- Ongoing work: payout retry backlog, see LED-1511
- Watch out for: card network maintenance Thursday 02:00-04:00 UTC
```

The incoming primary reads the note and confirms with a reply before 10:00 UTC on Tuesday.

## Runbooks

Every P1 and P2 alert links to a runbook in the alert description. If an alert has no runbook, create a ticket with the label `missing-runbook`. The most used runbooks are:

- `ledger-api` high 5xx rate.
- `atlas-worker` queue depth above 50,000 jobs.
- Postgres replication lag above 30 seconds.
- Certificate expiry within 14 days.

## Compensation and rest

- You receive an on-call allowance for each week as primary, paid with the monthly salary.
- If you are paged between 22:00 and 07:00 local time and work for more than 30 minutes, take the next morning off. You do not need to ask.
- If you had a hard week (more than five night pages), tell your manager. They will move you down the schedule.
- Public holidays count double toward the allowance.

## Your first on-call week

Before your first week as primary:

1. Shadow one full rotation as a third person. Siren supports a "shadow" role that receives all pages but does not escalate.
2. Do the on-call exercise in the staging cluster. It simulates a `ledger-api` outage.
3. Check that Siren can reach your phone: run "Send test page" from your profile.
4. Read the incident response process and the deployment runbook.
