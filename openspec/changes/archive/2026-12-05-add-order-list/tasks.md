## 1. SDD

- [x] 1.1 Specify the list and detail behavior and map scenarios to S2-09 cases.
- [x] 1.2 Synchronize the in-progress editor and navigation deltas.

## 2. Red

- [x] 2.1 Write failing unit tests for response schemas, status presentation, and URL filters.
- [x] 2.2 Write failing integration tests for the order sources.
- [x] 2.3 Write failing integration tests for the list and detail routes.
- [x] 2.4 Write the Playwright keyboard and accessibility scenarios.

## 3. Green

- [x] 3.1 Implement schemas, status chips, and filter parsing.
- [x] 3.2 Implement endpoints, example orders, and queries.
- [x] 3.3 Implement list, filters, and pagination.
- [x] 3.4 Implement read-only detail and preserve draft editing.
- [x] 3.5 Run Playwright and update the README.

## 4. Refactor

- [x] 4.1 Review the initial schemas, filters, and status presentation while keeping their tests green.
- [x] 4.2 Review the order sources while keeping their tests green.
- [x] 4.3 Review the routes and screens while keeping their tests green.

## 5. Consolidation

- [x] 5.1 Run targeted tests, format checks, lint, typecheck, coverage, build, Playwright, and strict OpenSpec validation.
- [x] 5.2 Review light and dark themes at 390 px and 1280 px using citi-distrilux-design and save screenshots.
- [x] 5.3 Write the change summary and evaluate ADR need.
- [x] 5.4 Record independent Gate 2 review and PR verification. Done: Gate 2 PASS from a fresh reviewer on `1a0b02a` after a FAIL on `4b4d66e`; PR #29 merged into `develop` as `fee7e63` (2026-12-05). Archived on Antonio's decision of 2026-12-05 (release readiness PR).
