## 1. SDD

- [x] 1.1 Confirm the back contract (PR #60, `openapi.json` at `471a77d`) and the repository conventions.
- [x] 1.2 Write the OpenSpec artifacts and validate them strictly.

## 2. Block (a): schema, api, format

- [ ] 2.1 Red: tests for `metric-format`, the Zod schema and the api (T02 unit).
- [ ] 2.2 Green: `types`, `api`, `lib/metric-format.ts`, example source.
- [ ] 2.3 Refactor.

## 3. Block (b): page, cards, filter

- [ ] 3.1 Red: page tests T01, T02, T03, T04, T05, T07.
- [ ] 3.2 Green: cards, period filter, queries, page, source hook.
- [ ] 3.3 Refactor.

## 4. Block (c): navigation and access

- [ ] 4.1 Red: T06 (menu by role, 403, no request for other roles).
- [ ] 4.2 Green: `navigation.ts`, `router.tsx`, `navigation-icon.ts`.
- [ ] 4.3 Refactor.

## 5. Block (d): e2e

- [ ] 5.1 Playwright and axe, T08, light and dark at 390 px and 1280 px.

## 6. Close

- [ ] 6.1 Gates, `docs/changes/add-monitoring-metrics.md`, Gate 2, PR.
