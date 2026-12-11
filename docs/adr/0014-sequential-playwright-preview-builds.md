---
title: ADR-0014
status: accepted
date: 2026-12-11
owners: [Bruno Rodrigues]
tags: [testing, playwright, ci]
supersedes: null
superseded_by: null
---

# 0014: Build Playwright previews sequentially

## Context

The order API-mode browser scenario needs real API-backed frontend sources and local route fakes. The existing browser project uses sample sources. Running two independent build commands concurrently caused the local E2E web servers to fail during startup and also raises peak memory use in CI.

## Decision

Keep two Playwright web servers, one for the existing sample build and one for the order API-mode build in `node_modules/.cache/dist-e2e-api`. Build the two output directories sequentially in the first server command; the API-mode server waits for its output and starts its own preview on port 4174. Both servers use local, secret-free API fakes.

## Consequences

### Positive

- API-mode tests can intercept order routes without changing source selection for unrelated browser tests.
- Sequential builds reduce concurrent memory use.

### Negative

- The E2E job takes longer because it builds and serves a second bundle.
- The second server startup depends on the first server finishing the API-mode build.

## Alternatives considered

### Use the sample-data build for both projects

Rejected because order API requests are never issued in the sample build and page routes cannot exercise the backend contract.

### Build both previews concurrently

Rejected because local startup failed under concurrent builds and would increase peak memory pressure.

## References

- `openspec/changes/harden-order-flow-tests/`
- `docs/changes/harden-order-flow-tests.md`
