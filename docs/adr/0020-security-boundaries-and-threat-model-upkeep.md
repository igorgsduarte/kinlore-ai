# ADR-0020: Security boundaries, filters and threat-model upkeep

Status: Accepted (2026-12-11)

## Context

ADR-0013 defines six layers of prompt-injection defense. It does not say which layers give a guarantee. The injection heuristics and the LLM judge are classifiers. A classifier has a false-negative rate, so it cannot be a guarantee. If the documentation does not make this difference, readers can expect too much from a filter, and a bypass report has no clear severity. A threat model that the project does not update in the same change as the code also becomes wrong in a short time.

## Decision

1. Each security control in `docs/SECURITY.md` has one kind: **boundary**, **filter** or **hardening** (section 2.1).
2. A boundary is a deterministic check with a regression test. Examples: RLS, the sandboxed fetcher, quarantine, human publish, the generative UI allow-lists and token scopes.
3. The injection heuristics and the LLM judge are filters. A filter bypass is a bug. The sample goes into the red-team data.
4. A judge error, a timeout or invalid judge output gives quarantine (fail closed).
5. A change that adds an input, an export channel or a boundary updates `docs/SECURITY.md` in the same pull request.
6. `docs/SECURITY.md` section 17 defines what counts as a vulnerability.

This ADR adds to ADR-0013. It does not replace it.

## Consequences

- Readers know what Kinlore guarantees and what it only measures.
- The red-team evaluation stays the measure for the filters. Its numbers are not a security guarantee.
- The acceptance reviewer has a clear rule to check for security-relevant changes.
- More documentation work in each pull request that touches an input or an export channel.

## Alternatives considered

- Keep one list of controls without kinds: simple, but a filter looks like a guarantee.
- Call the judge a boundary: not true. A classifier cannot guarantee a result for unknown payloads.
- Update the threat model once per milestone: the document is wrong between updates.
