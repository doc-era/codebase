# Backend test hardening — design

Date: 2026-12-08 · Scope: `apps/api`

## Intent

Be confident the system keeps working and that changes don't disrupt the
service. Coverage percentage is not a goal; it is only used as a map of
untested code. Baseline at the start: 77.5% lines / 62.8% branches.

## Goals / non-goals

- Goal: tests on the code whose failure would hurt customers most: signing,
  billing, background work, data deletion.
- Goal: a suite that only fails when something is actually broken (fix flaky specs first).
- Non-goal: coverage thresholds or CI gates on a percentage; testing
  controllers/DTOs/models that are already well covered.
- Anti-goal: tests that mock the thing under test into meaninglessness, or
  tests that encode current bugs as expected behaviour.

## Approaches considered

1. Risk-ordered gap filling with service-level tests (real fixtures).
   Catches logic bugs; misses wiring.
2. Journey (HTTP-level) tests only. Catches "the flow broke"; vague failures,
   misses crypto edge cases.
3. **Chosen: both.** Each area PR adds service-level tests plus one or two
   journey tests for that area's main flow.

## Plan of PRs (each off an up-to-date `dev`, one at a time)

0. Fix flaky specs (permission-sets spec asserting on a global table).
1. Signing: `document-signer/services/*` (PAdES/LTV, CRL/OCSP, chain
   extraction, render/extract), `users/certificates` validation. Real PDF and
   certificate fixtures generated in tests; sign → extract → validate round
   trip; revoked/expired/broken-chain cases with network (OCSP/CRL) stubbed at
   the HTTP boundary. Journey: create request → sign → download/validate.
2. Billing: org + admin Stripe use cases (create/update/sync subscription,
   product sync, payment methods) with the mocked Stripe client. Journey:
   webhook → subscription state → feature access.
3. Async: RabbitMQ consumers/listeners and scheduled tasks (signature
   reminders, trash cleanup) — idempotency, failure paths, DLQ behaviour.
4. Documents: trash (restore / permanent delete), dashboard use cases.
5. Intelligence: OCR and date parsing.

## Conventions (from CLAUDE.md)

- `createTestModuleBuilder`, never `imports: [AppModule]`; close modules in `afterAll`.
- Run on Node 22. Assertions must not depend on global tables other specs write
  to in parallel.
- If a new test exposes a real bug: fix it in the same PR when small and clear
  (separate commit, called out in the PR); otherwise leave it out of the
  assertions and list it in the PR description for a decision.
