---
change_id: add-monthly-revenue-tab
date: 2026-12-06
status: in-progress
owners: [Alam Guilherme Tavares Menezes]
tags: [sales-dashboard, revenue, accessibility]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-07-add-monthly-revenue-tab/
---

# S2-29 Monthly revenue in the sales dashboard

## Objective

Let managers and finance staff compare monthly invoiced revenue with the same month a year earlier and inspect a month's seller and product-category breakdowns in the portal (US-015).

## Change made

- Added **Evolução mensal** to `/painel` using the existing dashboard tabs and source setting. The monthly series loads on tab activation. The selected month identifies its own cached detail query.
- Added an SVG comparison chart with a shared signed scale, an equivalent screen-reader table, and a native button per month. The chart area scrolls on narrow screens and opens with the current month in view.
- Validate both S2-28 payloads at the API boundary. Render the authoritative totals in reais using the portal's currency helper. The example source generates fictitious data on the Recife calendar using the same response shapes.

## Resulting behavior

- The chart covers January 2025 through the current month. It displays the prior-year amount when available, distinguishes an uncovered month from a covered zero, and labels the partial current month.
- A mid-month coverage start shows its original date. A positive pending history count shows a notice above the chart with singular or plural copy.
- Arrow keys, Home, and End move within one tab stop. Enter, Space, and pointer selection open an eligible month. A pointer click on a bar also opens its detail. Uncovered months are focusable and skip the detail request.
- The detail shows the returned total and breakdown order, along with the prior-year figure supplied by the series. October 2026 and later display the data-source explanation when categories are unavailable. The detail is announced politely while focus stays on the month control.
- Series and detail failures have separate states and retry actions. An uncovered detail displays its no-data state following a single request. A protected 401 clears the session and the loaded figures through the existing portal session boundary.
- The example notice accompanies the chart and detail in the existing example mode. API mode displays the protected API results.

## Impact

The portal consumes two read-only, bearer-authenticated endpoints restricted to MANAGER and FINANCE. The series uses `GET /api/v1/sales-dashboard/monthly-revenue`. The detail adds the selected civil month to that path. The web release uses the existing `VITE_SALES_DASHBOARD_SOURCE` setting. Changing a deployed build to API mode remains an operational rollout step. Reverting the change removes the tab and the monthly requests. [Published S2-28 contract](https://github.com/citi-onboarding/pta-back_Equipe-Antonio/blob/1b15772/openapi.json).

## Validations executed

Run on 2026-12-06 with Node.js 22.15.0 and pnpm 12.5.1, against the web `origin/develop` base at `a548292`.

| Command                             | Observed result                                                                                                                                                                                                                                                                                          |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`    | Lockfile up to date. Dependency install and skill synchronization exited with code 0.                                                                                                                                                                                                                    |
| `pnpm format:check`                 | `All matched files use Prettier code style!`                                                                                                                                                                                                                                                             |
| `pnpm verify`                       | Typecheck and lint exited with code 0. `Test Files 103 passed (103)`, `Tests 1602 passed (1602)`. OpenSpec reported `10 passed, 0 failed`. The skills check passed.                                                                                                                                      |
| `pnpm test:coverage --maxWorkers 2` | `Tests 1602 passed (1602)`. Statements 97.44%, branches 94.96%, functions 98.14%, lines 98.15%. Configured coverage thresholds passed.                                                                                                                                                                   |
| `pnpm test --maxWorkers 2`          | `Test Files 103 passed (103)`, `Tests 1602 passed (1602)`.                                                                                                                                                                                                                                               |
| `pnpm build`                        | Vite transformed 385 modules and built the production bundle. The bundle carries the Vite warning for a chunk larger than 500 kB.                                                                                                                                                                        |
| `pnpm test:e2e`                     | The first full run returned `192 passed` and one order-editor failure. The full rerun with `CI=true` enabled the configured retries and exited with code 0, reporting `192 passed` and `1 flaky`. The order-editor test passed on retry. The monthly dashboard scenarios passed on their first attempts. |

The additional unit execution with `--pool threads` reported a failure in the existing order-flow test for an invalid response after an unconfirmed replacement. The required default pool, coverage run, and aggregate verification all passed.

On 2026-12-07, after the review corrections, the five focused cases passed and the full `pnpm verify` returned `103 passed` test files, `1606 passed` tests, and `10 passed, 0 failed` for OpenSpec. Formatting passed. The production build and the dashboard and access regression run completed with `27 passed` for `pnpm test:e2e e2e/sales-dashboard.spec.ts e2e/sales-dashboard-coverage.spec.ts e2e/access-denied.spec.ts`.

The four Chromium viewport and theme checks passed axe. Screenshot inspection confirmed the chart scroll stays within its card on phones and keyboard focus remains visible. Calculated token contrasts against the raised surface are 4.42:1 and 9.19:1 for the solid bars, and 4.42:1 and 3.70:1 for comparison and baseline strokes, in light and dark respectively. The blue focus outline also exceeds 3:1 against the raised and alternate surfaces.

- [390 px, light](screenshots/add-monthly-revenue-tab/dashboard-monthly-390-light.png)
- [390 px, dark](screenshots/add-monthly-revenue-tab/dashboard-monthly-390-dark.png)
- [1280 px, light](screenshots/add-monthly-revenue-tab/dashboard-monthly-1280-light.png)
- [1280 px, dark](screenshots/add-monthly-revenue-tab/dashboard-monthly-1280-dark.png)

## Related artifacts

- [OpenSpec proposal](../../openspec/changes/archive/2026-12-07-add-monthly-revenue-tab/proposal.md)
- [Design](../../openspec/changes/archive/2026-12-07-add-monthly-revenue-tab/design.md)
- [Sales dashboard delta](../../openspec/changes/archive/2026-12-07-add-monthly-revenue-tab/specs/sales-dashboard/spec.md)
- [Tasks and TDD evidence](../../openspec/changes/archive/2026-12-07-add-monthly-revenue-tab/tasks.md)
- ADR evaluation: Not applicable. The feature consumes an existing published contract and uses the existing protected transport, role boundary, query cache, and visual tokens. The SVG and its keyboard controls are a local and reversible choice. [Existing session policy](../adr/0006-end-session-on-protected-unauthorized-responses.md).

## Usage

Sign in as a manager or finance user. Open **Painel**, select **Evolução mensal**, and choose a covered month to open its detail. The preceding period is labeled **Mesmo mês do ano anterior**.

## Implementation notes

The browser uses source amounts for the plot and detail. Chart scaling converts those amounts into geometry. The accessible table sits in a visually hidden wrapper so the browser can contain its intrinsic width inside the page.

The first independent review against `origin/develop` at `a548292` returned **FAIL**. It found that the series validator accepts an absent first month or an internal calendar gap. It also found that the test for an uncovered month needs an assertion for the visible `sem dados` label. On 2026-12-07, the same reviewer rechecked both corrections and returned **PASS**. The validator now rejects both kinds of gap, and T03 checks the visible `sem dados` label. The remaining findings and acceptance results from the first review were unchanged.

The PR review against `develop` at `bf4613a` found that the series could mark the current month as closed, report totals outside coverage, or contradict its own prior-year figures. The portal now rejects these responses before rendering the chart. Five schema tests and five API-mode dashboard tests failed on their assertions before the fix and passed afterward with Node 22.23.2 and cached Vitest 4.1.11.
