---
title: Engineer onboarding guide
description: The first two weeks for a new engineer on the Ledger team, from laptop setup to the first production deploy.
tags: [onboarding, new-hire]
---

# Engineer onboarding guide

Welcome to the Ledger team. This guide takes you through your first two weeks. Your onboarding buddy will check in with you every day of the first week. Ask them anything; there are no silly questions here.

## Before day 1

Your manager has already:

- ordered your laptop (it arrives configured with disk encryption and the device agent),
- created your accounts for SSO, Slack, Git and the ticket tracker,
- picked your onboarding buddy,
- added you to the `ledger-eng` and `ledger-onboarding` groups.

## Day 1: access and setup

1. Log in with SSO and register your **hardware security key**. You need it for any access to production tools. You will get two keys; keep the second one at home.
2. Join these Slack channels: `#ledger-eng`, `#ledger-help`, `#deploys`, `#incidents`, `#ledger-releases`.
3. Install the development tools. Run the bootstrap script from the `dev-setup` repository:

   ```bash
   git clone git@git.lanternfish.internal:ledger/dev-setup.git
   cd dev-setup
   make bootstrap
   ```

   `make bootstrap` installs the JDK 21, Go 1.23, Python 3.13 with uv, Docker, the kestrel CLI, the shoal CLI and the Keystone CLI. It takes about 25 minutes. If it fails, post the last 30 lines of output in `#ledger-help`.

4. Request access in the access portal. Pick the role **"Ledger engineer (base)"**. It gives read access to staging, the log store and the dashboards. Production read access comes later (see Week 2).

## Day 2: run the platform locally

Clone `ledger-api` and run it with its dependencies:

```bash
git clone git@git.lanternfish.internal:ledger/ledger-api.git
cd ledger-api
make up        # starts Postgres, the job queue and a fake bank connector
make seed      # creates 20 test merchants with balances
make run
```

Then follow the tutorial `docs/tutorial-first-payout.md` in the repository. It takes you through creating a payout with `curl` and watching it move through `pending`, `in_transit` and `paid` in the local database.

Read the architecture overview and the glossary in the team wiki the same day.

## Day 3: first pull request

Your buddy has tagged a few tickets with `good-first-ticket`. Pick one and open a pull request **by the end of day 3**. It can be small: a typo in an error message is a fine first change. The goal is to go through the review process (see the code review guidelines), not to ship a feature.

## Days 4 and 5: learn the domain

- Attend the "Money 101" session with the treasury team. It explains settlement, payout rails (SEPA, ACH) and why money takes days to move.
- Read the last three postmortems in the incident tracker. They show how the system fails in practice.
- Pair with your buddy on a real ticket for at least half a day.

## Week 2

| Goal                                | How                                                                                                                                                 |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Get production read access          | Complete the "Production data handling" training (about 40 minutes), then request the role "Ledger engineer (prod-read)". Your manager approves it. |
| Deploy to production                | Do one deployment with your buddy watching, following the deployment runbook.                                                                       |
| Understand on-call                  | Read the on-call handbook. You join the rotation as a shadow after month 2 and as primary after month 3.                                            |
| Ship a change behind a feature flag | Use Beacon, following the feature flag guide.                                                                                                       |

## Who to ask

| Topic                                      | Where                           |
| ------------------------------------------ | ------------------------------- |
| Anything technical                         | Your buddy, then `#ledger-help` |
| Laptop and accounts                        | `#it-help`                      |
| Access requests stuck for more than 2 days | Your manager                    |
| Security questions                         | `#sec-help`                     |
| Payroll, benefits, time off                | The People portal               |

## The 30-day check-in

At the end of your first month, your manager holds a 30-minute check-in. Bring feedback about this guide: what was missing, what was wrong, what was slow. The last person to join updates this page; that may be you.
