## 1. SDD

- [x] 1.1 Record in the task file and the prompt:
  - the back decisions D1 (`not_covered` only for a week that ends before the coverage start), D2 (coverage starts on 2026-10-01 without history) and D3 (current seller), from Kaio, 2026-12-05;
  - the sample coverage of four weeks.
- [x] 1.2 Write the delta spec for the arrows, the no-data state and the sample coverage.
- [x] 1.3 Pass gate 1 (independent review of the task, the prompt and this change) before any test or production code.

## 2. Red: the developer writes the failing tests

TDD runs without a pause between phases when every test passes (Kaio, 2026-12-05). A Red run must fail on an assertion, not on an import, a type or the environment.

- [x] 2.1 Feature boundary (`src/features/sales-dashboard/__tests__/week-coverage.test.ts`, with the real `getWeeklyRevenue` against MSW):
  - `isWeekNotCovered` holds for a `400` with `reason` `not_covered` and for `WeekNotCoveredError`;
  - it does not hold for:
    - a `400` with `reason` `open`;
    - a `400` without `reason`, even when its `detail` says the week is not covered;
    - a `400` with `reason` `not-covered`;
    - a `500` with `reason` `not_covered`;
    - a network failure.
- [x] 2.2 Query options (`src/features/sales-dashboard/__tests__/`):
  - with the shared `createQueryClient`, never a client with `retry: false`, a refused week is requested once;
  - a `500` is retried once.
- [x] 2.3 Sample data (`example-sales-dashboard.test.ts`):
  - at 2026-11-30 00:00 in Recife, the week of 2026-11-02 has zero previous totals and passes the response schema;
  - the week of 2026-10-26 is rejected with `WeekNotCoveredError`;
  - consecutive covered weeks still chain;
  - the existing test that walks `2026-10-12`, `2026-11-02` and `2026-11-23` at 2026-12-02 is rewritten to covered weeks, since 2026-10-12 is now outside the sample coverage.
- [x] 2.4 Page (`src/app/routes/dashboard-page.test.tsx`, MSW, `api` mode):
  - going back from 2026-10-12 requests 2026-10-05 and shows its figures;
  - a `not_covered` week:
    - shows its dates and `Sem dados para esta semana`, without amounts or `Tentar novamente`;
    - disables `Semana anterior` and sends no earlier request;
    - `Próxima semana` returns to the later week's figures;
  - a `400` with `reason` `open`, and one without `reason` whose `detail` says the week is not covered, show the error state;
  - the old earliest-week test is rewritten to the API-driven limit.
  - In `example` mode, four steps back reach the no-data state.
- [x] 2.5 Browser (`e2e/sales-dashboard-coverage.spec.ts`, Playwright + axe, sample mode):
  - four `Semana anterior` steps by keyboard reach `Sem dados para esta semana`;
  - the button is disabled and `Próxima semana` is focusable;
  - axe reports no violations in light and dark schemes at 390 px, without horizontal scroll.

## 3. Green

- [x] 3.1 Add `lib/week-coverage.ts` with `WeekNotCoveredError` and `isWeekNotCovered`, which checks the `400` body with Zod. `get-weekly-revenue.ts` stays transport only.
- [x] 3.2 Stop retries for a week without data in `weeklyRevenueQueryOptions`.
- [x] 3.3 Give the sample source its four-week coverage.
- [x] 3.4 Show the no-data state and derive `Semana anterior` from it in `dashboard-page.tsx`. Delete `week-limits.ts`.

## 4. Refactor

- [x] 4.1 Remove comments that mention 2026-10-12 or S1-16's limit. Keep the no-data state's markup next to the other states. Keep every test green.

## 5. Consolidation

- [ ] 5.1 Review the no-data state with `citi-distrilux-design` in light and dark schemes at 390 and 1280 px.
- [ ] 5.2 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`, and record the output lines.
- [x] 5.3 Run `openspec validate follow-revenue-week-coverage --strict`.
- [x] 5.4 Write `docs/changes/follow-revenue-week-coverage.md` from `docs/templates/change.md`, with the ADR evaluation, and add its index row.
- [ ] 5.5 Pass gate 2 (independent review of the diff), then prepare the pull request body with the research plan and the back PR link.
