## Why

The approved prototype ("DistriLux · Alam", Portal web) shows the manager's and finance's dashboard as one page: a thirteen-week revenue chart with a normal band, two figures for the selected week and today, and week details that open in a window. The portal still splits the same data into three tabs, so a manager cannot see how the last week compares with the quarter before it without stepping back one week at a time. This is part B1 of the "portal igual ao protótipo" plan, after the visual pass of S2-27 (web #45).

## What Changes

- **BREAKING (screen):** `/painel` loses its three tabs. It shows, in this order: the date and a greeting, the sample notice when applicable, the `Faturamento semana a semana` chart, the indicators, `Detalhes da semana` with `Análise de vendas` and `Clientes em atraso`, and `Evolução mensal` at the end. The level-1 heading becomes `Bom dia`, `Boa tarde` or `Boa noite` by the time in Recife.
- The chart shows thirteen closed weeks, fetched with seven weekly requests (each answer carries its week and the week before). A week without data never becomes a bar or a zero. Each bar is a button that selects its week.
- A normal band (first to third quartile of the twelve weeks before the newest) colors the bars and labels the selected week `Abaixo do normal`, `Dentro do normal` or `Acima do normal`. Without twelve weeks the band and the labels are hidden.
- Arrows on the chart move the thirteen-week window to older weeks and back, replacing the week arrows of S2-22.
- `Faturamento · semana de dd/mm a dd/mm` and `Hoje · em atraso` replace the weekly cards and `Clientes em atraso hoje`.
- `Análise de vendas` and `Clientes em atraso` show the start of their lists in a card and open the whole list in a window that grows from the card and returns to it. The seller and state filters only highlight a row: the API returns the two cuts separately and the portal does not cross them.
- The weekly change becomes a signed percentage with one decimal, without arrows.
- Sample weekly data covers fourteen weeks instead of four, so that the sample chart is full.

In scope: the dashboard page for managers and finance, its sample data, a shared modal window, two new icons and the chart tokens. Out of scope (later parts of the plan or without data in the API): `Hoje · risco de perda` (B2, after S3-05), the subtitle, `Pautas da semana`, `Resumo da semana` and menu counters (B3), the manager's customer record (B4), the first name in the greeting (the session has only e-mail and role), the prototype's footnote on customers without a seller and the toast (no action of this page confirms anything). Backend, mobile, permissions and other routes do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sales-dashboard`: the manager's and finance's dashboard becomes a single page with the thirteen-week chart, normal band, indicators, week details in windows and the monthly section; the sample weekly data grows to fourteen weeks.

## Impact

- **Business:** managers and finance read the last week against the quarter before it at a glance. The same figures as before, from the same routes; nothing is estimated or inferred.
- **API contract:** unchanged. The page reads `GET /api/v1/sales-dashboard/weekly-revenue` (now up to seven times per window, plus one for an odd week selected), `GET /api/v1/sales-dashboard/overdue-customers` and `GET /api/v1/sales-dashboard/monthly-revenue` (now when the page opens), and `.../monthly-revenue/{month}` after a month is chosen. All three are open to MANAGER and FINANCE; the page calls nothing that would answer 403 to either. Nine requests per visit stay far below the API's limit of 100 per minute per address.
- **Security and privacy:** figures stay in the query cache of the session, never in browser storage, and are dropped on sign-out and 401 as before. Sample names stay invented.
- **Code:** `src/app/routes/dashboard-page.tsx`, `src/features/sales-dashboard`, a new `src/shared/ui/modal.tsx`, `src/shared/ui/icon.tsx`, `src/shared/ui/card.tsx`, `src/shared/styles/globals.css` and the tests and browser tests that looked for the `Painel` heading or the tabs. No new package or public setting.
