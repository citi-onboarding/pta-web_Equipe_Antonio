## Why

Order flow tests do not yet prove that seller and finance actions remain idempotent across sessions, nor that offline clicks are discarded. Finance queue edge cases and Playwright API-mode configuration also need executable coverage before S3-41 fixes are separated into reviewable pull requests.

## What Changes

- Add a two-context Playwright scenario with an in-memory API contract fake and request counts for submit, forward, and approval.
- Add unit coverage for offline order actions, finance ceiling inconsistencies, queue refresh recovery, and Playwright environment configuration.
- Record confirmed defects as expected failures on the test branch; address each confirmed finding in a separate fix change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is test hardening and tooling; runtime behavior requirements do not change. `skip_specs: true` is set in `.openspec.yaml`.

## Impact

Business impact is limited to stronger evidence for order submission and finance decisions. Security boundaries and API contract remain unchanged; browser tests use only a local fake API. A second Playwright build in API mode increases CI duration and build memory. No dependencies are added.

In scope: portal tests, Playwright test configuration, and isolated follow-up fixes for S3-41-A1 through A5. Out of scope: backend, real API, ERP, AI, and homologation.
