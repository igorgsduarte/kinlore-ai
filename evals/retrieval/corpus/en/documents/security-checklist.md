---
title: Engineering security checklist
description: Security checks for every change, secret storage in Keystone and vulnerability patch deadlines.
tags: [security, secrets, vulnerabilities, checklist]
---

# Engineering security checklist

Use this checklist when you design a feature, write the code and review a pull request. The security team owns this page; send questions to `#sec-help`.

## Secrets

- [ ] No secret is in the code, in a config file in Git, in a Docker image layer or in a CI log.
- [ ] Secrets are stored in **Keystone**, our secrets manager, under the path `ledger/<service>/<env>/<name>`.
- [ ] Services read secrets at startup through the Keystone sidecar. They never write secrets to disk.
- [ ] Every secret has an owner and a rotation period. Database passwords rotate every **30 days**, API keys of third parties every **90 days**.
- [ ] If a secret leaks (for example in a public gist or a log), revoke it first, then rotate it, then report it in `#sec-incidents`. Do not just delete the commit.

The pre-commit hook `lf-secret-scan` blocks common secret patterns. CI runs the same scan on every pull request.

## Authentication and authorization

- [ ] Every new endpoint requires authentication. Public endpoints are listed in `quill-gateway/config/public-routes.yaml` and reviewed by security.
- [ ] Authorization is checked in the service, not only in the gateway. Never trust a merchant ID from the request body; take it from the token.
- [ ] Internal service calls use mTLS with certificates issued by the internal CA. Certificates live for 72 hours and rotate automatically.
- [ ] Staff access to production uses SSO with a hardware key. Shared accounts are not allowed.

## Input and output

- [ ] Validate all input at the boundary: types, lengths, ranges, allowed values.
- [ ] Use bound parameters for every SQL query. String concatenation in SQL fails the review.
- [ ] Encode output for its context. The merchant dashboard uses React and never sets `dangerouslySetInnerHTML`.
- [ ] Outbound HTTP calls to URLs supplied by merchants (for example webhook endpoints) go through the egress proxy, which blocks private and metadata IP ranges.

## Data protection

- [ ] Card numbers never enter our systems. The card vault of the payment provider tokenizes them.
- [ ] Personal data (names, emails, bank account numbers) is encrypted at rest and masked in logs. See the logging conventions.
- [ ] Bank account numbers are shown with only the last four digits in the dashboard and in support tools.
- [ ] Data exports for merchants are signed URLs that expire after **15 minutes**.

## Dependencies

- [ ] New dependencies have a license on the allow-list (MIT, Apache-2.0, BSD, ISC, MPL-2.0). Copyleft licenses need approval from legal.
- [ ] New dependencies are actively maintained: a release in the last 12 months, and more than one maintainer.
- [ ] Lockfiles are committed. CI fails on a dependency that is not pinned.

## Vulnerability patch deadlines

The nightly dependency scan and the container image scan create tickets automatically. Fix them within these deadlines, counted from when the ticket is created:

| CVSS score  | Severity | Deadline               |
| ----------- | -------- | ---------------------- |
| 9.0 to 10.0 | Critical | 48 hours               |
| 7.0 to 8.9  | High     | 14 days                |
| 4.0 to 6.9  | Medium   | 60 days                |
| 0.1 to 3.9  | Low      | Next quarterly cleanup |

If the vulnerable code is not reachable, you can request an exception. Write the reason in the ticket and get approval from the security team. Exceptions expire after 90 days.

## Threat modeling

A threat model is required for any feature that:

- moves money in a new way,
- adds a new kind of external integration,
- stores a new category of personal data, or
- changes authentication.

Book a 45-minute session with the security team through the `#sec-help` channel. Bring a data flow diagram.
