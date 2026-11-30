## Why

Every Monday the DistriLux sales manager spends about four hours assembling the weekly revenue report, and nobody has a single list of customers with overdue receivables to chase sellers about (PRD US-013, US-014; S1-17). The API side is implemented in S1-16 (back PR #12, `GET /api/v1/sales-dashboard/weekly-revenue` and `GET /api/v1/sales-dashboard/overdue-customers`), but it was not yet on the back `develop` when this change started (it entered as `361680f` on 2026-11-29), so the portal must ship the screens with clearly labelled sample data while the real calls are ready and tested.

## What Changes

- `/painel` (MANAGER and FINANCE) stops being a placeholder and shows two tabs:
  - **Semana**: the last closed week (Monday to Sunday, Recife time) with its revenue, the previous week's revenue, the change in percent and in reais, the number of overdue customers, and revenue by seller and by state. Arrows select another week, never beyond the last closed week and never before the earliest week the API covers (2026-10-12).
  - **Clientes em atraso**: every overdue customer with seller, overdue amount, and longest delay, ordered from the longest delay, a seller filter defaulting to `Todas as carteiras`, and a row that expands the customer's overdue receivables.
- New address `/clientes-em-atraso` with a new SELLER menu entry `Clientes em atraso`: the same list limited by the API to the seller's portfolio, without seller column or filter. MANAGER, FINANCE, and ADMIN get the no-access page there.
- A public build setting `VITE_SALES_DASHBOARD_SOURCE` (`example` or `api`, default `example`) chooses the data source. In `example` mode both pages show fictitious data in the API's validated shape and the notice `Dados de exemplo · os números reais entram quando o servidor estiver pronto`. In `api` mode the pages call the two routes with the session token. A failed or invalid real response shows an error with `Tentar novamente`; it never turns into zeros or into sample data.
- Loading, empty, and error states for both tabs and the seller page. Data loaded under one session is not shown after sign-out, a rejected session, or a different user's sign-in.
- Shared money formatting (cents to `R$ 1.234,56`, negatives included) and civil-date formatting (`YYYY-MM-DD` to `dd/mm/aaaa` without timezone shifts).

### In Scope

The two pages, the menu entry, the source setting, sample data, real HTTP calls validated with Zod, the states above, unit, integration, and Playwright + axe tests, light and dark screenshots at 390 and 1280 px, and the change summary.

### Out of Scope

Products sold, the high-risk customers card (F27), the monthly evolution tab (F15), the manager app (F16), report export, the `Atualizado em` sync badge (S1-14), global handling of a `401` from protected requests (owned by S1-19 per the S1-07 decision of 2026-11-29), any API change (S1-16 has no seller query parameter; the manager's seller filter works on the authorized list the API returns), the DistriLux v2 token migration, and a `StatusChip` or `Button` that these screens do not need. Switching the deployed portal to `api` mode is a configuration step after S1-16 and S1-04 reach `develop`.

## Capabilities

### New Capabilities

- `sales-dashboard`: Weekly revenue comparison and overdue-customer lists in the portal, the sample/real data source, and their loading, empty, and error states.

### Modified Capabilities

- `portal-navigation`: The SELLER menu gains `Clientes em atraso`, `/clientes-em-atraso` joins the known addresses (no-access page for other roles), and `/painel` leaves the list of placeholder destinations. (The capability is introduced by the in-flight change `add-portal-navigation`.)

## Impact

- **Business:** Fernanda reads the weekly report and the overdue list on screen instead of building them by hand; sellers see their own overdue customers. Revenue follows RN-17 as computed by the API; money follows RN-13; portfolios follow RN-08. The PRD's "current week" (US-013) is superseded by the decision of 2026-11-26 recorded on the S1-17 card: the last closed week.
- **Security:** both routes require the Bearer session token through the existing protected client; the API enforces role and portfolio. Hiding the menu entry and the no-access page are presentation only. Responses are validated with Zod and kept only in the in-memory query cache, never in browser storage. `VITE_SALES_DASHBOARD_SOURCE` is public and carries no secret.
- **API contract:** consumes the S1-16 contract as implemented on `feat/s1-16-painel-comercial` (`fd8af94`), without changes. Before switching to `api` mode, the integrated `openapi.json` on the back `develop` must be compared with the schemas here (done on 2026-11-29 against `361680f`: no difference).
- **Code:** new feature `src/features/sales-dashboard/`; new `src/app/routes/overdue-customers-page.tsx`; changes to `src/app/routes/dashboard-page.tsx`, `src/app/router.tsx`, `src/app/navigation.ts`, and the environment schema; new `src/shared/lib/currency.ts`, a civil-date formatter in `src/shared/lib/`, and `src/shared/ui/card.tsx`; `Dockerfile`, `.env.example`, and `README.md` gain the new variable; MSW handlers, unit, integration, and Playwright tests. No new dependency or secret.
- **Dependencies between changes:** built on `add-portal-sign-in` (S1-04) and `add-portal-sign-out` (S1-07); archive after them and after `add-portal-navigation`.
