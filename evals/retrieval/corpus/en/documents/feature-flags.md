---
title: Feature flag guide
description: How to name, roll out, and remove feature flags in Beacon, including kill switches.
tags: [feature-flags, beacon, rollout]
---

# Feature flag guide

We use **Beacon**, the internal feature flag service, to separate deployment from release. Code can reach production turned off, and we turn it on for a few merchants first.

## Kinds of flags

| Kind        | Purpose                                         | Maximum lifetime                              |
| ----------- | ----------------------------------------------- | --------------------------------------------- |
| Release     | Hide unfinished work, then roll it out          | 90 days                                       |
| Experiment  | A/B test with a metric                          | 60 days                                       |
| Kill switch | Turn off a risky feature quickly in an incident | No limit                                      |
| Permission  | Turn a feature on for a merchant plan           | No limit, but prefer the entitlements service |

Release and experiment flags are temporary. Beacon marks them as **stale** when they pass their maximum lifetime, and the owner gets a ticket every week until the flag is removed.

## Naming

Flag keys use the format `<team>.<feature>.<kind>`, in lowercase with underscores inside each part:

- `ledger.instant_payouts.release`
- `ledger.fx_quote_cache.experiment`
- `ledger.webhook_retries.kill`

Every flag has an owner (a person, not a team), a ticket and a one-sentence description in Beacon.

## Rolling out

Roll out a release flag in steps. Wait at least one business day between steps, and watch the dashboards of the feature.

1. Internal test merchants only (the segment `lanternfish-internal`).
2. 1% of merchants.
3. 10% of merchants.
4. 50% of merchants.
5. 100% of merchants.

Percentage rollouts in Beacon are sticky per `merchant_id`: a merchant who saw the feature at 10% still sees it at 50%. Never roll out by request, because the same merchant would see the feature appear and disappear.

## Reading flags in code

Use the Beacon SDK. It caches all flags in memory and refreshes them every **30 seconds** over a streaming connection. A flag check does not make a network call.

```kotlin
if (beacon.isEnabled("ledger.instant_payouts.release", merchantId)) {
    instantPayoutService.create(request)
} else {
    standardPayoutService.create(request)
}
```

Rules:

- Always pass a default value that is safe if Beacon is unreachable. For release flags, the default is `false`. For kill switches, the default keeps the feature **on**, so that a Beacon outage does not turn off production features.
- Check a flag once per request and pass the result down. Do not check the same flag in ten places.
- Do not use flags in database migrations. A migration must work whatever the flag state.

## Kill switches

A kill switch lets the incident commander turn off a feature in seconds without a deployment. Any feature that calls a third-party provider or moves money in a new way must have one.

To use a kill switch during an incident:

```bash
beacon set ledger.webhook_retries.kill --value off --reason "INC-0457"
```

The change reaches all pods within 30 seconds. Beacon writes the change, the person and the reason to the audit log.

## Removing a flag

When a release flag is at 100% for two weeks without problems:

1. Remove the flag check and the old code path in one pull request.
2. Deploy it.
3. Archive the flag in Beacon. Do not delete it; the audit history stays.

A flag that is still in code but archived in Beacon returns its default value and logs the warning event `beacon.archived_flag_read`.
