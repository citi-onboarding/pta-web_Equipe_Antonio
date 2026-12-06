## Why

The Semana tab stops `Semana anterior` at the fixed week of 2026-10-12. That date was copied from the API's S1-16 limit (`src/features/sales-dashboard/lib/week-limits.ts`). Task S2-22 makes the API sum the spreadsheet history before 2026-10-01, so Fernanda can go back to 2025. A fixed date in the browser would hide those weeks, and it would drift again with each history load.

## What Changes

- **Real mode.** The portal stops guessing the earliest week. It reads the API's answer instead: a `400` Problem Details whose `reason` is `not_covered` means the selected week has no data.
  - The Semana tab shows that week's dates and `Sem dados para esta semana`, without amounts and without `Tentar novamente`.
  - `Semana anterior` is disabled; `Próxima semana` still leads back.
  - The portal reads only the `reason` member, never the `detail` text (decision of 2026-11-29).
  - A refused week is not retried automatically.
- Any other error keeps today's error state with `Tentar novamente`. That includes a `400` without `reason`, with `reason: "open"` or with an unknown value.
- **Removed:** the constant `EARLIEST_WEEK_START` and `src/features/sales-dashboard/lib/week-limits.ts`.
- **Sample mode.** Without the constant, sample data needs its own start. Sample data covers the last closed week and the three weeks before it, and refuses earlier weeks the way the API refuses an uncovered week. The earliest sample week compares with a previous week of zero, so sample mode shows the same no-data state.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sales-dashboard`: these requirements change:
  - the week arrows follow the API's `not_covered` answer instead of a fixed earliest week;
  - a `not_covered` answer is a no-data state, not a failure;
  - sample data has a start of coverage and refuses earlier weeks.

## Impact

- **Code:**
  - `src/features/sales-dashboard/lib/week-coverage.ts` (new): recognizes the `reason` of a `400` with Zod, at the feature boundary;
  - `src/features/sales-dashboard/queries/sales-dashboard-queries.ts`: no retry for a refused week;
  - `src/features/sales-dashboard/lib/example-sales-dashboard.ts`: sample coverage;
  - `src/features/sales-dashboard/components/data-states.tsx`: no-data state;
  - `src/app/routes/dashboard-page.tsx`, around line 83: arrows and state;
  - `src/features/sales-dashboard/lib/week-limits.ts`: deleted;
  - tests, and a new Playwright spec.
- **API contract:** the web consumes the existing `reason` member of the weekly-revenue `400` (pta-back S1-16, kept by pta-back `include-history-in-weekly-revenue` of the same task). There is no new request or field.
  - The back pull request should merge first.
  - Against an API without it, the arrow reaches 2026-10-05 and gets `not_covered`, which this change shows as the no-data state.
- **Security:** no change. Only the `reason` member of an error body is read and validated with Zod, and the body is never displayed. No `VITE_*` setting changes.
- **Business:** managers and finance can browse every week the API has data for. The first week without data says so instead of showing an error.
- **Out of scope:** the back-end sums (pta-back pull request of S2-22), monthly revenue (F15), the overdue tabs, the order of the `/painel` tabs, the keyboard E2E of `e2e/sales-dashboard.spec.ts` (changed by open PR #35), and any visual change beyond the no-data message.
