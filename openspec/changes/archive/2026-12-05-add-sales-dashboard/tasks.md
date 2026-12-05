## 1. SDD

- [x] 1.1 Confirm the specs and design against the S1-17 task card extraction, the approved execution prompt (test IDs T01–T13), PRD US-013/US-014, and the S1-16 contract on `feat/s1-16-painel-comercial` (`fd8af94`).
- [x] 1.2 Run `pnpm exec openspec validate add-sales-dashboard --strict --no-interactive` and `pnpm spec:validate`.

## 2. Red (the developer writes the tests first; one slice at a time, with confirmation before each phase)

- [x] 2.1 Slice i — environment: tests for `VITE_SALES_DASHBOARD_SOURCE` absent (→ `example`) and with an unknown value (error naming the variable) (T01).
- [x] 2.2 Slice ii — shared formatting: tests for cents → reais including `0` and negatives with `−` (T02), and for civil dates: `dd/mm/aaaa` under a UTC−10:00 time zone, adding weeks across a month and a year, and the last closed week on Sunday 22:00 and Monday 00:00 in Recife (T03).
- [x] 2.3 Slice iii — weekly change: tests for rise, fall, the two exact halves, no change, a tiny rise, and a zero previous week (T04).
- [x] 2.4 Slice iv — contract and transport: MSW tests for both routes (relative path, `weekStart` only when given, Bearer header from the injected client, `500` → `ApiError`, body outside the schema → `ApiContractError`) (T05), and sample data accepted by the same schemas for several weeks (T06).
- [x] 2.5 Slice v — manager page: integration tests of `/painel` with MSW for the Semana tab, week arrows and limits, slow abandoned response, overdue tab, filter, expansion by keyboard, empty states, loading, independent errors, retry, a `401` hiding loaded figures, and sample mode sending no request and showing the notice (T07).
- [x] 2.6 Slice vi — seller page: integration tests of `/clientes-em-atraso` without seller column or filter, empty state, and sample notice (T08).
- [x] 2.7 Slice vii — navigation: update `navigation.test.ts`, `router.test.tsx`, and `providers.test.tsx` for the new SELLER entry, no access for MANAGER/FINANCE/ADMIN without any overdue request, and the nine title-only destinations (T09).
- [x] 2.8 Slice viii — session isolation: sign-out followed by another user's sign-in with pending requests shows none of the previous figures; no figure in `localStorage` or `sessionStorage` (T10).
- [x] 2.9 Slice ix — architecture and browser: extend `tests/architecture/literal-colors.test.ts` to the new feature and shared files (T11); write `e2e/sales-dashboard.spec.ts` with keyboard use, axe, and no horizontal scroll at 390 px for both pages in light and dark schemes, plus screenshots at 390 and 1280 px (T12).

## 3. Green

- [x] 3.1 Add the variable to the environment schema, `env.ts`, `.env.example`, the `Dockerfile`, and the README table.
- [x] 3.2 Add `src/shared/lib/currency.ts`, the civil-date module, and `src/shared/ui/card.tsx`.
- [x] 3.3 Add `src/features/sales-dashboard/` (`types/`, `api/` real and sample fetchers, `queries/`, `components/`, change calculation).
- [x] 3.4 Fill `src/app/routes/dashboard-page.tsx`, add `src/app/routes/overdue-customers-page.tsx`, the navigation entry, and the source selection in the app layer.
- [x] 3.5 Run each slice's tests after its code.

## 4. Refactor

- [x] 4.1 Remove duplication between the manager tab and the seller page only if both stay simple; keep layer boundaries (`src/app → src/features → src/shared`) and all tests green.

## 5. Consolidation

- [x] 5.1 Review both pages with `citi-distrilux-design web` in light and dark schemes at 390 px and 1280 px, and copy the screenshots to `docs/changes/screenshots/add-sales-dashboard/`.
- [x] 5.2 Check that sample names and codes do not appear in the DistriLux spreadsheets, with a script run outside the repository, and record the result in the task evidence (T13).
- [x] 5.3 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build`, `pnpm test:e2e`, and `pnpm exec openspec validate add-sales-dashboard --strict --no-interactive`.
- [x] 5.4 Write `docs/changes/add-sales-dashboard.md` from `docs/templates/change.md` and record that no ADR is needed (D1–D9 are local and reversible), or create one if review finds a cross-cutting decision.
- [x] 5.5 Obtain the Gate 2 verdict from an independent reviewer, then, only on Kaio's request, open the pull request against `develop` declaring its dependency on PRs #5 and #6 and including the research plan; archive only after the user's explicit confirmation. Done: Gate 2 PASS after the `7920320` fixes and at `aff58a5` (Bruno, 2026-11-29); PR #8 merged into `develop` as `8ad4f8f` (2026-11-30). Archived on Antonio's decision of 2026-12-05 (release readiness PR).

## 6. Review fixes (PR #8, `citi-review-change`)

- [x] 6.1 Red: integration test on `/painel` in real mode where the chosen seller leaves the overdue list on refresh; it must fail with an empty table.
- [x] 6.2 Green: derive the active seller from the sellers present, falling back to `Todas as carteiras`.
- [x] 6.3 Map the sample-data and large-percentage tests to the new scenarios (spec only, no code change).
- [x] 6.4 Refactor: move the sample data generation from `api/` to `lib/` (an `api/*.ts` function only calls the injected transport), with all tests green.
- [x] 6.5 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build`, and `pnpm exec openspec validate add-sales-dashboard --strict --no-interactive`.

## 7. Antonio's review (PR #8, 2026-11-29)

- [x] 7.1 Rebuild on `develop` `6fde183` (#5, #6, #7 merged): merge `develop` and keep only `05994b7..aff58a5`; same 63 files as the original diff; resolve the three test conflicts and the two public variables side by side.
- [x] 7.2 Red: the comparison card's dates, with both years across New Year; the overdue count's own `Posição em`; the limit of `Próxima semana` after a newer closed week; the failed week's dates hidden; a seller who leaves and returns is not reselected; both tab panels linked (unit and browser). All seven failed on assertions.
- [x] 7.3 Green: `previousWeekTitle` in `weekly-revenue-view.tsx`; `Posição em` under the count; `latest` taken from the answer without `weekStart`; `weekStart` hidden while the week is in error; the seller filter state reset when the seller leaves; `TabPanel` always rendered with `hidden` and `tabIndex`.
- [x] 7.4 Alam's review (PR #8): in `example` mode the seller page showed every sample portfolio. Red in `overdue-customers-page.test.tsx` (three rows instead of two); Green: `overdueCustomersQueryOptions(source, "all" | "own")`, the portfolio in the query key, and the sample source returning only `EXAMPLE_OWN_SELLER` for `own`. His second point (the filter coming back) is 7.2/7.3.
- [x] 7.5 Point the contract references at `361680f` and record decision D10.
- [x] 7.6 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm test:datetime-timezones`, `pnpm build`, and `pnpm test:e2e`.
