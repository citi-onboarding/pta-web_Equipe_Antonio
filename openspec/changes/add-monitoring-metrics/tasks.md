## 1. SDD

- [x] 1.1 Confirm the back contract (PR #60, merged as `c1bf4b6`, schemas checked on the back `develop` at `0057163`) and the repository conventions.
- [x] 1.2 Write the OpenSpec artifacts and validate them strictly.

## 2. Block (a): schema, api, format

- [x] 2.1 Red: tests for `metric-format`, the Zod schema and the api (T02 unit).
- [x] 2.2 Green: `types`, `api`, `lib/metric-format.ts`, example source.
- [x] 2.3 Refactor.

## 3. Block (b): page, cards, filter

- [x] 3.1 Red: page tests T01, T02, T03, T04, T05, T07.
- [x] 3.2 Green: cards, period filter, queries, page, source hook.
- [x] 3.3 Refactor.

## 4. Block (c): navigation and access

- [x] 4.1 Red: T06 (menu by role, 403, no request for other roles).
- [x] 4.2 Green: `navigation.ts`, `router.tsx`, `navigation-icon.ts`.
- [x] 4.3 Refactor.

## 5. Block (d): e2e

- [x] 5.1 Playwright and axe, T08, light and dark at 390 px and 1280 px.

## 6. Close

- [x] 6.1 Gates and `docs/changes/add-monitoring-metrics.md`.
- [x] 6.2 Gate 2 and PR (review fixes from the 09/12 correction plan 08: credit-limit label, own source setting, empty-period sources, dated sync).
