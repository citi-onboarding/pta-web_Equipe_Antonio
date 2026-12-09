## 1. SDD

- [x] 1.1 Confirm the back S3-18 shapes in `openapi.json` (back PR #61, `cd0da2e`), the existing triage and navigation specs and route guards; map every scenario to a test.
- [ ] 1.2 Obtain the independent review of this change before production code (Gate 1 of the web prompt is approved).

## 2. Red

- [x] 2.1 Write failing unit tests for the Zod boundaries, the problem messages and the example source (T03, T05, T08).
- [ ] 2.2 Write failing integration tests for the detail page panel (T01, T02, T04).
- [ ] 2.3 Write failing integration tests for the queue page, navigation and router (T06, T07).
- [ ] 2.4 Write the Playwright flow with axe for the new UI (T09).

## 3. Green

- [x] 3.1 Implement schemas, api functions, problems, queries and the example source.
- [ ] 3.2 Implement the forward panel and compose it on the detail page.
- [ ] 3.3 Implement the queue page, menu entry, icon and route.

## 4. Refactor

- [ ] 4.1 Simplify while keeping tests green; review tokens, labels, light and dark schemes at phone and desktop widths using citi-distrilux-design.

## 5. Consolidation

- [ ] 5.1 Run format:check, verify, test:coverage, build, test:e2e; validate this change with `openspec validate add-document-forwarding --strict`.
- [ ] 5.2 Write `docs/changes/add-document-forwarding.md`, run the review (Gate 2) and prepare the PR with the research plan.
