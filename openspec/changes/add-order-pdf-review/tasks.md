## 1. SDD

- [x] 1.1 Confirm the S3-03 OpenAPI shapes, existing order and triage specs, and route guards; map every new scenario to a test.
- [x] 1.2 Obtain an independent Portão 1 review of the task prompt and this change before production code.

## 2. Red

- [x] 2.1 Write failing API contract and example source tests for creation and imported-line reads.
- [x] 2.2 Write failing route and editor tests for role gating, loading, failures, line review, escaped text, ERP prices and no automatic submission.
- [x] 2.3 Add a Playwright accessibility flow for the new UI.

## 3. Green

- [x] 3.1 Implement Zod boundaries, injected API functions, queries and example sources under the existing source settings.
- [x] 3.2 Compose the seller action and editor route; show origin, review lines and price differences without changing the submit path.

## 4. Refactor

- [x] 4.1 Simplify the implementation while retaining green tests; review tokens, accessible labels, light and dark schemes at phone and desktop widths using citi-distrilux-design.

## 5. Consolidation

- [x] 5.1 Run pnpm install, targeted tests, format:check, lint, typecheck, test --maxWorkers 2, test:coverage, test:e2e and build; validate this OpenSpec change strictly. The local pnpm launcher required direct pinned/local binaries; the final full-suite rerun passed 1,870 tests.
- [x] 5.2 Document actual test evidence and the S3-03 integration dependency; run Portão 2 review and prepare the PR body with the research plan.
