## Context

- `src/app/routes/dashboard-page.tsx` disables `Semana anterior` when `shownWeekStart <= EARLIEST_WEEK_START`. The constant (2026-10-12) lives in `src/features/sales-dashboard/lib/week-limits.ts`.
- `getWeeklyRevenue` lets every non-2xx answer surface as `ApiError` (`status`, `body`) from the shared transport (`src/shared/lib/api/errors.ts`).
- `QueryResult` (`components/data-states.tsx`) turns any error into `Não foi possível carregar os dados.` with `Tentar novamente`. The shared query client retries once (`src/shared/lib/query/create-query-client.ts`, `retry: 1`).
- The back of the same task (pta-back `include-history-in-weekly-revenue`) keeps the `400` with `reason` `open` or `not_covered`. With the history loaded, `not_covered` now means "the week ends before the first loaded receivable".
- The decision of 2026-11-29 says the web reads `reason`, never `detail`.
- Sample mode had no limit of its own; the page constant stopped it at 2026-10-12.
- `e2e/sales-dashboard.spec.ts` is rewritten by open PR #35 (S2-24).

## Goals / Non-Goals

**Goals:**

- No fixed earliest week in the browser: the API's `reason` decides.
- A refused week reads as a week without data, not as a failure, and the user can go forward again.
- Sample mode keeps a visible first week, so the same state can be seen and tested without the API.

**Non-Goals:**

- Showing the coverage start date (the API's `detail` names it, but the web never reads `detail`).
- Monthly revenue, overdue tabs, back-end sums.
- Restyling the Semana tab.

## Decisions

### 1. A predicate in `lib/` recognizes a week without data

`src/features/sales-dashboard/lib/week-coverage.ts` holds the recognition:

- `WeekNotCoveredError`, the error the sample source throws for a week before its coverage;
- `isWeekNotCovered(error)`, which answers true for that error, or for an `ApiError` with status `400` whose body passes a Zod schema: an object whose `reason` is the literal `not_covered`, other members ignored.

`api/get-weekly-revenue.ts` keeps only calling the transport (`AGENTS.md`: an `api/*.ts` function only calls the injected transport). This follows the feature-level predicates that read `ApiError` bodies in `document-triage/lib/read-refusal.ts` and `ai-spend-limit.ts`.

The query options and the page both ask the predicate, so the two sources are treated alike.

Alternatives considered:

- Catch and rethrow inside `api/get-weekly-revenue.ts`. Rejected: it puts error mapping in a transport-only file, and the sample source in `lib/` would import from `api/`.
- Return a union (`revenue | not covered`) as query data. Rejected: the page and every source would change shape for one state, and TanStack Query's data would then mix figures with refusals.
- Read `detail`. Rejected by the decision of 2026-11-29.
- Ask the API for the coverage start in a new field. Rejected: the card asks the web to read the `reason`; a new contract field would widen both pull requests.

### 2. No retry for a refused week

`weeklyRevenueQueryOptions` sets `retry` to stop when `isWeekNotCovered` holds and keep the client's single retry for other errors. A deterministic refusal is never sent twice.

### 3. The page derives the arrow limit from the current answer

- `notCovered` is `weekly.isError && isWeekNotCovered(weekly.error)`.
- While it is true:
  - `QueryResult` shows the no-data state in place of the error state;
  - the week label keeps the requested dates;
  - the breakdowns stay hidden;
  - `Semana anterior` is disabled.
- `Próxima semana` follows its current rule, so the user can go back to covered weeks.
- Without a selected week (the API's default week refused), there are no dates to show and `Semana anterior` stays disabled as today.

The limit is not stored. Each selected week asks the API and reads its own answer. This also follows a history load made while the page is open.

### 4. A no-data state in `data-states.tsx`

`QueryResult` gains an optional render for a known "no data" error.

- The weekly area uses it to show `Sem dados para esta semana` with `role="status"`, the same element and classes as `LoadingState` (`text-ink-muted`).
- No new token, color or component is introduced. The message is text, not a color status (`citi-distrilux-design`).
- Other callers of `QueryResult` keep today's behavior.

### 5. Sample coverage of four weeks

`getExampleWeeklyRevenue` rejects with `WeekNotCoveredError` a week that ends before the Monday three weeks before the last closed week. It reports zero previous totals for the earliest covered week.

Four weeks keep the Playwright path short (four `Semana anterior` steps) and stay relative to the current instant, so the test does not age. The figures stay invented, and the sample-data notice is unchanged.

Alternatives considered:

- A fixed sample start date. Rejected: the distance from the last closed week grows every week, and so does the test.
- No sample limit. Rejected: sample mode would go back forever, and the no-data state could only be seen against the API.

### 6. A separate Playwright spec

`e2e/sales-dashboard-coverage.spec.ts` covers the no-data state:

- the keyboard path to it;
- the disabled `Semana anterior`;
- axe in light and dark schemes at 390 px.

It stays out of `e2e/sales-dashboard.spec.ts`, which open PR #35 rewrites, to avoid a merge conflict.

### ADR evaluation

No ADR:

- the decision is local to the sales-dashboard feature and reversible;
- it applies the 2026-11-29 decision that clients read `reason`.

## Risks / Trade-offs

- **Deploy order.** If the web merges before the back:
  - the old API refuses 2026-10-05 and earlier weeks with `not_covered`;
  - the arrow then stops one week earlier than today, on a no-data week instead of a disabled button.

  Both PR descriptions ask for the back first.

- **Partial first week.** The week that contains the first loaded receivable compares with zero. The existing text `sem faturamento na semana anterior` applies (back decision D1).
- **Sample range.** Sample mode now shows four weeks instead of reaching 2026-10-12. That is acceptable for invented data.
- **A forged `400`.** A malformed or foreign `400` body without the exact `reason` stays an error. The portal shows nothing from that body.
