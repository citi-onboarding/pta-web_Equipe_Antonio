## Why

Order flow tests do not yet prove that seller and finance actions remain idempotent across sessions, nor that offline clicks are discarded. Finance queue edge cases and Playwright API-mode configuration also need executable coverage before the S3-41 changes are handed off.

## What Changes

- Add a two-context Playwright scenario with a local API contract fake, held mutation responses and request counts for submit, forward and approval.
- Add unit coverage for offline order and contact actions, finance ceiling inconsistencies, queue refresh recovery and Playwright environment configuration.
- Fix confirmed findings in the same consolidated pull request as the regression tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orders`: offline order mutations are not replayed after reconnection; finance approval follows a consistent ceiling response; a failed queue read recovers through `Tentar de novo` without repeating a decision.
- `churn-risk`: offline contact actions are not replayed after reconnection.
- `portal-delivery`: each browser test server receives the complete public source configuration, with the order-flow server using API mode.

## Impact

The change prevents accidental replay of offline mutations and hides finance approval for contradictory ceiling data. Security boundaries and the API contract remain unchanged; browser tests use only local route fakes. The second Playwright build increases CI duration. No dependencies are added.

In scope: portal tests, Playwright configuration, and fixes for S3-41-A1 through A5 in one PR. Out of scope: backend, real API, ERP, AI and homologation.
