---
change_id: follow-revenue-week-coverage
date: 2026-12-05
status: in-progress
owners: [Kaio]
tags: [sales-dashboard, navigation]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-06-follow-revenue-week-coverage/
---

# Follow the API's week coverage on the dashboard

## Objective

Stop the Semana tab's `Semana anterior` where the API has no data, instead of at the fixed week of 2026-10-12, so the weeks the API now answers from the spreadsheet history are reachable (task S2-22).

## Change made

- New `src/features/sales-dashboard/lib/week-coverage.ts`:
  - `WeekNotCoveredError`, the sample source's refusal;
  - `isWeekNotCovered(error)`, true for that error or for an `ApiError` with status `400` whose body passes a Zod schema with `reason` equal to `not_covered`. Other members, including `detail`, are ignored (decision of 2026-11-29).
- `weeklyRevenueQueryOptions` sets its own `retry`: none for a week without data, one for other errors, as the shared client does.
- `getExampleWeeklyRevenue` covers the last closed week and the three before it. It rejects an earlier week with `WeekNotCoveredError`, and its first covered week compares with zero.
- `QueryResult` (`components/data-states.tsx`) takes an optional `noData` flag that shows the new `NoDataState` (`Sem dados para esta semana`, `role="status"`, `text-ink-muted`) instead of the error state.
- `src/app/routes/dashboard-page.tsx` derives `notCovered` from the weekly query's error, keeps the requested week's dates, and disables `Semana anterior` while it holds.
- `src/features/sales-dashboard/lib/week-limits.ts` (`EARLIEST_WEEK_START`) is deleted.
- `api/get-weekly-revenue.ts` is unchanged: it still only calls the transport.

## Resulting behavior

- `Semana anterior` stays enabled before 12/10/2026 while the API answers with figures.
- A week the API refuses with `reason` `not_covered`:
  - shows its dates and `Sem dados para esta semana`, without amounts, breakdowns or `Tentar novamente`;
  - disables `Semana anterior`, so no earlier week is requested;
  - is requested once, without a retry;
  - lets `Próxima semana` return to the later week with its figures.
- A `400` with `reason` `open`, with `reason` `not-covered`, or without `reason` (even with a `detail` that mentions the week is not covered) still shows `Não foi possível carregar os dados.` with `Tentar novamente`.
- In sample mode, four `Semana anterior` steps from the last closed week reach the week without data.

## Impact

- Depends on pta-back `include-history-in-weekly-revenue` (same task). The back should merge first: with the old API, `not_covered` arrives for 2026-10-05, so the arrow stops one week earlier than today, on a week without data instead of a disabled button.
- No new route, token, color or dependency. The no-data state reuses the loading state's element and classes.
- `e2e/sales-dashboard-coverage.spec.ts` is a new file, kept apart from `e2e/sales-dashboard.spec.ts`, which open PR #35 rewrites.

## Validations executed

Run on 2026-12-05 with Node 22 (logs in the task folder, `tasks/S2-22/`):

- Red, predicate tests: 2 failed on assertions, 6 passed. Green: 8 passed.
- Red, query and sample tests: 3 failed on assertions, 8 passed. Green: 34 feature tests passed.
- Red, page tests: 3 failed on assertions, 22 passed. Green: 59 page and feature tests passed.
- Playwright: `e2e/sales-dashboard-coverage.spec.ts` and `e2e/sales-dashboard.spec.ts`, 13 passed. With the previous page restored, both new browser tests failed on their assertions.
- `pnpm typecheck` and `pnpm lint` passed after each slice.
- Gates on `96fdb13` with the 1280 px browser tests later committed as `616dc41`:
  - `pnpm format:check` and `pnpm build` exited 0;
  - `pnpm verify`: 1141 tests in 89 files passed;
  - `pnpm test:coverage`: 97.51% of lines;
  - `pnpm test:e2e`: 176 passed, including the four runs of `e2e/sales-dashboard-coverage.spec.ts` (390 and 1280 px, light and dark).
- `openspec validate follow-revenue-week-coverage --strict`: `Change 'follow-revenue-week-coverage' is valid`.

## Related artifacts

- Proposal: `openspec/changes/archive/2026-12-06-follow-revenue-week-coverage/proposal.md`
- Design: `openspec/changes/archive/2026-12-06-follow-revenue-week-coverage/design.md`
- Specs: `openspec/changes/archive/2026-12-06-follow-revenue-week-coverage/specs/sales-dashboard/spec.md`
- Tasks: `openspec/changes/archive/2026-12-06-follow-revenue-week-coverage/tasks.md`
- ADR: not applicable. The decision is local to the sales-dashboard feature and reversible, and it applies the 2026-11-29 decision that clients read `reason` (design, "ADR evaluation").

## Usage

- With `VITE_SALES_DASHBOARD_SOURCE=api`, open Painel › Semana and select `Semana anterior` until the week without data.
- With `example` (the default), the same stop appears after four steps.

## Implementation notes

- TDD ran without a pause between phases while every test passed, as Kaio authorized for this task on 2026-12-05.
- The page tests' query client sets `retryDelay: 0`, because the weekly query's own retry overrides the test client's `retry: false`.
- The web never reads the API's `detail`, so the coverage start date is not shown.
- `docs/changes/add-sales-dashboard.md` still describes the S1-16 limit of 2026-10-12. This change supersedes that part.
