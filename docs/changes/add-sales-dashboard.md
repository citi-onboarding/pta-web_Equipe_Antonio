---
change_id: add-sales-dashboard
date: 2026-11-29
status: in-progress
owners: [Kaio]
tags: [sales-dashboard, portal, accessibility]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-05-add-sales-dashboard/
---

# S1-17 Weekly revenue and overdue customers in the portal

## Objective

Give the sales manager and finance staff the weekly revenue report and a single list of customers with overdue receivables on screen (PRD US-013, US-014), and give each seller the overdue customers of their own portfolio. The S1-16 API is not yet on the back `develop`, so the screens ship with labelled sample data while the real calls are ready and tested.

## Change made

- New feature `src/features/sales-dashboard/`: Zod schemas of the two S1-16 responses (civil dates validated with `z.iso.date()`), fetchers for `GET /api/v1/sales-dashboard/weekly-revenue` and `.../overdue-customers` through the injected client, invented sample data in the same shape, a `SalesDashboardSource` (`api` or `example`), query options keyed by source and week, the weekly change calculation, and presentational components (tabs, week navigation, revenue cards and breakdowns, overdue table with filter and expandable receivables, loading/error/sample states).
- `/painel` (`src/app/routes/dashboard-page.tsx`) shows the `Semana` and `Clientes em atraso` tabs; new `/clientes-em-atraso` (`src/app/routes/overdue-customers-page.tsx`) for SELLER, with a new menu entry in `src/app/navigation.ts`.
- `src/app/sales-dashboard-source.ts` reads the new public build setting `VITE_SALES_DASHBOARD_SOURCE` (`example` | `api`, default `example`) and binds the real source to the protected client that sends the session token.
- Shared: `src/shared/lib/currency.ts` (cents to `R$ 1.234,56`, U+2212 minus for negatives), `src/shared/lib/civil-date.ts` (format `YYYY-MM-DD` as `dd/mm/aaaa`, add days, today and last closed week in Recife at UTC−03:00, all in UTC day numbers), and `src/shared/ui/card.tsx` (a titled region).
- Environment: schema, `env.ts`, `.env.example`, `Dockerfile` build argument, and README table gain `VITE_SALES_DASHBOARD_SOURCE`.
- Visual: only `bg-background`, `text-foreground`, and `currentColor` with opacity, as S1-04 decision D11; status and change are carried by arrow, sign, and text. The DistriLux v2 token migration remains its own change.

## Resulting behavior

- A manager or finance user opening `/painel` sees the last closed week (Monday to Sunday, Recife), `Faturamento da semana`, `Semana anterior` with the change (`▲ +14,5% · +R$ 23.300,00`, `▼ −3,2% · −R$ 967,50`, `■ 0,0% · sem variação`, or `sem faturamento na semana anterior`), the overdue-customer count, and revenue by seller and by state in the API's order.
- `Semana anterior` and `Próxima semana` move by one week; `Próxima semana` is disabled on the last closed week and `Semana anterior` on the week of 2026-10-12. A late answer for an abandoned week never replaces the selected one.
- The `Clientes em atraso` tab shows `Posição em dd/mm/aaaa`, the columns Cliente, Vendedor, Valor vencido, and Maior atraso in the API's order, a `Todas as carteiras` seller filter, and rows that expand by keyboard or pointer to list each overdue receivable.
- A seller sees `Clientes em atraso` in the menu and the same list of their own portfolio without the seller column or filter; managers, finance users, and admins get the no-access page there without any overdue request.
- In `example` mode every page shows `Dados de exemplo · os números reais entram quando o servidor estiver pronto` and sends no sales-dashboard request. In `api` mode a failed or invalid response shows `Não foi possível carregar os dados.` with `Tentar novamente`, never zeros or sample figures, and a `401` hides figures already on screen.
- After sign-out and another user's sign-in, none of the previous user's figures appear while the new requests are pending; no figure is written to browser storage.

## Impact

- **Routes and navigation:** new SELLER destination `/clientes-em-atraso`; `/painel` is no longer a title-only page. Existing unit and browser tests that listed the seller menu now expect five entries.
- **API contract:** consumes the S1-16 contract as implemented on `feat/s1-16-painel-comercial` (`fd8af94`) without changes. Before switching to `api`, compare the integrated `openapi.json` on back `develop` with `src/features/sales-dashboard/types/sales-dashboard.ts`. Done on 2026-11-29 against `361680f`, the S1-16 squash on back `develop`: no difference.
- **Environment and delivery:** new public build setting `VITE_SALES_DASHBOARD_SOURCE`; the image declares it as a build argument with default `example`, so deployments without it keep sample mode. Switching to real data is a Railway build argument plus a redeploy; rollback is setting it back to `example`.
- **Shared code:** `currency.ts`, `civil-date.ts`, and `Card` are new in `src/shared`, for S1-19 to reuse.
- **Dependencies between changes:** built on `add-portal-sign-in` (S1-04, PR #5) and `add-portal-sign-out` (S1-07, PR #6); merge and archive after them and after `add-portal-navigation`. On 2026-11-29 the branch was rebuilt on `develop` after #5, #6, and #7 (S1-14) were merged; S1-14's `VITE_ERP_SYNC_INTERVAL_MINUTES` and this `VITE_SALES_DASHBOARD_SOURCE` sit side by side in every file that lists the public variables.
- **Risk:** the earliest week (2026-10-12) is mirrored from the S1-16 service; if the API extends coverage, the arrow stops early until the constant changes.

## Validations executed

**After Antonio's review (2026-11-29, rebuilt on `develop` `6fde183`, with the fixes of decision D10 and of Alam's review):** Node 24.12.0, pnpm 12.5.1.

- `pnpm format:check` ok; typecheck and lint without errors; `pnpm exec vitest run --maxWorkers 2` → `Test Files 45 passed (45)`, `Tests 392 passed (392)`; `spec:validate` → `Totals: 6 passed, 0 failed (6 items)`; `skills:check` ok.
- Coverage (`--maxWorkers 2`) → `All files | 97.42 | 94.15 | 96.59 | 97.84`.
- `pnpm test:datetime-timezones` → 33/33 in UTC and in Tokyo. `pnpm build` → 242 modules.
- `CI=true pnpm test:e2e` → `65 passed`, including the tab-panel links and the dates on the comparison and overdue cards, with axe at 390 and 1280 px in light and dark.
- With the default worker count, this machine under load fails timing tests in S1-07 and S1-14 files too, and so does `develop` itself (8 of 321 under coverage); CI does not run coverage.

**Before the rebuild (Kaio):**

All on Node 22.23.2 and pnpm 12.5.1, branch `feat/s1-17-painel-comercial`, on the final code (after commit `210d10b`, with this document):

- `pnpm format:check` → `All matched files use Prettier code style!`
- `pnpm verify` → typecheck and lint without errors; `Test Files 40 passed (40)`, `Tests 305 passed (305)`; `spec:validate` → `Totals: 5 passed, 0 failed (5 items)`; `skills:check` ok.
- `pnpm test:coverage` → `Tests 305 passed (305)`, `All files | 97.02 | 91.44 | 96.44 | 97.36`; new files between 89% and 100% of lines.
- `pnpm build` → `✓ built in 656ms`.
- `pnpm test:e2e` (after `210d10b`) → `54 passed (54.8s)`, including `e2e/sales-dashboard.spec.ts` (keyboard, seller menu, no-access, and axe with no violations plus no horizontal scroll at 390 and 1280 px in light and dark).
- `docker build --build-arg VITE_SALES_DASHBOARD_SOURCE=api` and `docker build` without it → both images built; their bundles contain ``VITE_SALES_DASHBOARD_SOURCE:`api` `` and ``VITE_SALES_DASHBOARD_SOURCE:`example` `` respectively.
- `pnpm exec openspec validate add-sales-dashboard --strict --no-interactive` → `Change 'add-sales-dashboard' is valid`.
- Sample names and codes checked against the DistriLux spreadsheets and the extracted PDF texts by a script outside the repository: 0 occurrences after renaming the receivable numbers, which first matched real ids in `titulos.csv`.

Screenshots: [`screenshots/add-sales-dashboard/`](screenshots/add-sales-dashboard/) — `dashboard-week`, `dashboard-overdue`, and `seller-overdue` at 390 and 1280 px, light and dark.

## Related artifacts

- Proposal: [`openspec/changes/archive/2026-12-05-add-sales-dashboard/proposal.md`](../../openspec/changes/archive/2026-12-05-add-sales-dashboard/proposal.md)
- Specs: [`sales-dashboard`](../../openspec/changes/archive/2026-12-05-add-sales-dashboard/specs/sales-dashboard/spec.md), [`portal-navigation`](../../openspec/changes/archive/2026-12-05-add-sales-dashboard/specs/portal-navigation/spec.md)
- Design: [`openspec/changes/archive/2026-12-05-add-sales-dashboard/design.md`](../../openspec/changes/archive/2026-12-05-add-sales-dashboard/design.md)
- Tasks: [`openspec/changes/archive/2026-12-05-add-sales-dashboard/tasks.md`](../../openspec/changes/archive/2026-12-05-add-sales-dashboard/tasks.md)
- ADRs: Not applicable. The change consumes the S1-16 contract without altering it, adds a reversible feature-local build switch, and keeps the session and storage rules of ADR-0002 and ADR-0003 unchanged; none of the triggers in `docs/adr/README.md` (durable boundary or data contract, significant dependency or provider, new security/privacy/compatibility invariant, recurring disagreement) is reached.

## Usage

- Local sample mode: leave `VITE_SALES_DASHBOARD_SOURCE` unset (or `example`).
- Real data against a local API: set `VITE_SALES_DASHBOARD_SOURCE=api` and `VITE_API_URL` to the pta-api origin, sign in, and open `/painel` (MANAGER or FINANCE) or `/clientes-em-atraso` (SELLER).
- Deployed portal: add the Railway build argument `VITE_SALES_DASHBOARD_SOURCE=api` only after S1-16 and S1-04 are merged and deployed, then redeploy.

## Implementation notes

- In `api` mode the last closed week is the one the API returns without `weekStart`; the browser clock decides it only in `example` mode.
- Errors take precedence over cached data in every area, so a `401` hides figures already loaded; global `401` handling (redirect to `/entrar`) is owned by S1-19, per S1-07 decision D4.
- The manager's seller filter works on the list the API authorizes; options are the sellers present, sorted with `localeCompare(…, "pt-BR")`, matched by exact string.
- `pnpm gen:feature` was not used: it writes production files together with tests.
- `tests/generators/check-agent-skills.test.ts` failed once under full-suite load and passed alone and on the next full run; unrelated to this change.
