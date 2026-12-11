# Timeline format

Each timeline line has this shape:

```text
HH:MM — <actor role> <past-tense verb> <object>. (<source>)
```

- Use UTC. If the incident crosses midnight, add the date on the first line of each new day: `2026-12-05 00:03 — ...`.
- Use roles, not names: "on-call", "IC", "operations lead", "a merchant", "the canary".
- Use a past-tense verb: fired, acknowledged, rolled back, declared, raised, paged.
- Put the source in brackets: an alert name, a message link, a deploy ID.

Good:

```text
09:12 — Alert "ledger-api 5xx rate above 2%" fired. (Siren P1)
09:14 — On-call acknowledged the page. (Siren)
09:21 — IC raised severity from SEV3 to SEV2. (#inc-20261204-eu-payouts)
09:26 — Operations lead rolled back ledger-api to 2026.11.3. (kestrel deploy 8812)
09:31 — 5xx rate returned to baseline. (Grafana)
```

Bad:

```text
9:12am Sam saw some errors
around 9.20 we decided it's bad
```

Keep at most 40 lines. Merge repeated events ("09:40 to 10:10 — on-call retried the payout batch 6 times").
