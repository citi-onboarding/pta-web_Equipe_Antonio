---
change_id: add-monitoring-metrics
date: 2026-12-09
status: in-progress
owners: [Equipe Antonio]
tags: [monitoring-metrics, portal, manager]
related_adrs: []
openspec_change: openspec/changes/add-monitoring-metrics/
---

# S3-19 Manager's monitoring metrics screen (web)

## Objective

Give the sales manager a `Métricas` screen that shows, per Recife month, whether the portal reduces retyping and whether triage and contacts produce results (PRD 3.2, 3.3 and 7.6, F31), exactly as the back answers `GET /api/v1/monitoring-metrics` (back S3-19, PR #60).

## Change made

- **Feature `src/features/monitoring-metrics/`:**
  - `types/monitoring-metrics.ts`: the Zod mirror of the back contract (`monitoring-metrics.schemas.ts` on the back `develop` at `0057163`, PR #60 merged as `c1bf4b6`). Null blocks and null figures stay null.
  - `api/get-monitoring-metrics.ts` and `api/monitoring-metrics-source.ts`: the injected-client call (no query for the default period, `from` and `to` when chosen) and the example or API source.
  - `lib/`: `metric-format.ts` (percent from basis points, reason texts, measured-since text), `month-range.ts`, `period-subtitle.ts` (period and update times in Recife time) and `example-monitoring-metrics.ts` (invented figures, including the 10 of 20 orders example).
  - `queries/monitoring-metrics-queries.ts`: the query options, keyed by source and both months, with no automatic retry.
  - `components/`: `PeriodFilter` (two month selects and `Aplicar`) and the four cards (`PortalShareCard`, `CreditCard`, `TriageCorrectionsCard`, `ChurnContactsCard`).
- **Composition in `src/app`:** `routes/monitoring-metrics-page.tsx` reuses the dashboard states (`QueryResult`, `SampleDataNotice`) from `sales-dashboard`, because a feature cannot import another feature; `monitoring-metrics-source.ts` follows one new public build setting, `VITE_MONITORING_METRICS_SOURCE` (default `example`), apart from the dashboard's `VITE_SALES_DASHBOARD_SOURCE`. `navigation.ts`, `router.tsx` and `layouts/navigation-icon.ts` add `/metricas` for the MANAGER.
- `dashboard-page.tsx` is not edited.

## Resulting behavior

- The MANAGER sees `Métricas` after `Painel` and opens `Métricas de acompanhamento`. SELLER, FINANCE and ADMIN do not see it, get the access-denied page at `/metricas`, and send no request. A 403 from the server also shows the access-denied page.
- The first load sends no query and shows the server's default month. `De` and `Até` choose a period (from 01/2025 to the current month, at most 12 months, never an end before the start); `Aplicar` sends one request with `from` and `to`. A 400 shows `Período inválido.`
- Per month, newest first, four cards: the portal share (`50%` and `10 de 20 pedidos do ERP`, or `Indisponível` with the reason and the portal count), credit, triage corrections and churn contacts. A null block shows `Sem medição neste mês` with `Medido desde dd/mm/aaaa` or `Ainda sem medição`; a zero shows `0`. The current month carries the chip `Mês em andamento`.
- A line under the pending finance stock, `Fontes medidas desde:`, gives the day each source began to be measured, or `ainda sem medição`. A null `portalShare` block shows `Sem medição neste mês`, never a message that reads as zero orders.
- The credit card names its first figure `Barrados pelo limite de crédito` and says that refusals for overdue titles or an inactive customer are not counted (they stay in draft, with no record).
- `Última sincronização` carries the day and the time, like `ERP contado até`.
- The triage card says how many confirmed contracts (`contractsNotMeasured`) are left out of the contract figures, and nothing when there are none.
- The contacts card says the purchase after a contact is a temporal association and not a cause. The pending finance stock shows once, as `Pedidos aguardando o financeiro agora: N`.
- Loading, error with retry, `Nenhum dado neste período.` (still with the pending finance stock and `Fontes medidas desde:`), invalid-response error and the sample notice are shown. No export control exists.

## Impact

- Reads the protected `GET /api/v1/monitoring-metrics` of back PR #60. Until that PR is deployed, `VITE_MONITORING_METRICS_SOURCE=example` (the default) keeps the screen on labelled samples, even where the dashboard reads the API.
- No back or mobile change and no new dependency. One new public build setting, `VITE_MONITORING_METRICS_SOURCE` (default `example`). No change to `dashboard-page.tsx`.
- The percent is never computed in the browser: it is `shareBasisPoints / 100`, or `Indisponível`.

## Validations executed

- `pnpm exec vitest run src/features/monitoring-metrics src/app/routes/monitoring-metrics-page.test.tsx src/app/navigation.test.ts`: passed.
- `pnpm format:check`: all files use Prettier code style.
- `pnpm verify` (typecheck, lint, 145 test files with 2,272 tests, `openspec validate --all --strict`, skills check): passed.
- `pnpm test:coverage`: 145 files, 2,272 tests passed; 97.77% statements, 98.47% lines.
- `pnpm build`: succeeded.
- `pnpm test:e2e`: 316 of 318 passed on the first full run. The two failures were an outdated expectation of the manager menu in `e2e/sign-in.spec.ts` (fixed) and a flaky `finance-queue.spec.ts` case at 390 px; both files passed on a rerun (46 of 46). `e2e/monitoring-metrics.spec.ts`: 6 of 6, with axe WCAG 2 A/AA and 2.1 A/AA clean and no horizontal scroll at 390 px and 1280 px in light and dark.
- `openspec validate add-monitoring-metrics --strict`: valid.

## Related artifacts

- [Proposal](../../openspec/changes/add-monitoring-metrics/proposal.md)
- [Design](../../openspec/changes/add-monitoring-metrics/design.md)
- [Monitoring-metrics specification](../../openspec/changes/add-monitoring-metrics/specs/monitoring-metrics/spec.md)
- [Portal-navigation delta](../../openspec/changes/add-monitoring-metrics/specs/portal-navigation/spec.md)
- [Tasks](../../openspec/changes/add-monitoring-metrics/tasks.md)
- ADR: Not applicable. The screen follows the existing source switch, injected client and card patterns without a new durable boundary.

## Usage

Sign in as a manager and open `Métricas`. With `VITE_MONITORING_METRICS_SOURCE=example` the screen shows sample figures with a notice; with `api` it reads the back route after PR #60 is deployed.

## Implementation notes

- The contract was rechecked after back PR #60 was merged (`c1bf4b6`), against `monitoring-metrics.schemas.ts` on the back `develop` at `0057163`.
- `Aplicar` is a secondary button so a period costs one request. The page keeps the applied period outside the server's answer so a 400 does not lose the choice.
- The back has no ERP backfill: months before the ERP count began show `Indisponível` with the reason, and sources show `Medido desde` the day they began.
