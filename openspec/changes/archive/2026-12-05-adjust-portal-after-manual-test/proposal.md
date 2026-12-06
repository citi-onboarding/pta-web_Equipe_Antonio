## Why

The project manager tested the portal by hand on 05/12/2026 and listed friction that slows sellers, the sales manager, finance and the admin down: the password disappears after a wrong attempt, the customer search is lost when returning from a record, an unavailable `+ Novo pedido` looks available, the short-search hint appears while typing and far from the product field, quantities need an extra `Atualizar` click, order filters need an `Aplicar filtros` click, the admin cannot start a synchronization, and the dashboard's overdue count looks like a figure of the selected week. These fixes are web-only and use contracts the API already serves.

## What Changes

- Sign-in: a failed attempt keeps the typed password (masked again); a `Mostrar senha`/`Ocultar senha` toggle reveals or hides it. **BREAKING** for the previous rule that cleared the password.
- Customer search: the search text is kept only in the state of the tab's history entry for the list, so `← Clientes` and the browser back button restore the search and its results while the address stays `/clientes`. The rule that keeps search text out of the URL and browser storage stays (manager's decision on 05/12/2026, "memória da aba").
- Customer record: the unavailable `+ Novo pedido` uses a visibly unavailable style with accessible contrast; a `Títulos vencidos` badge appears beside the status badge when the record has overdue receivables.
- Customer and product search: `Digite ao menos 2 caracteres para buscar.` appears only after the person stops with exactly one character; in the order editor it sits right under the product search field.
- Order editor: the table price stands out in product results; the add button shows `Adicionar` (the product name stays in its accessible name) and `Adicionado ✓` in the success tone once the product is in the order; line quantities save on their own after a pause or when the field loses focus, and the `Atualizar` button is removed.
- Order lists: status and seller filters apply on their own (seller after a pause); the `Aplicar filtros` button is removed; filters stay in the URL.
- Synchronization page (ADMIN): `Sincronizar agora` runs one round through `POST /api/v1/erp-sync/run`, explains each outcome, refreshes the header badge and shows the latest runs from `GET /api/v1/erp-sync/runs`.
- Dashboard: the overdue count moves out of the week area and reads `Clientes em atraso hoje` with its `Posição em dd/mm/aaaa`.

Out of scope (need API work): listing customers before typing, the overdue badge in search results, overdue counts per week.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `auth`: sign-in failure keeps the password; the password field gains a show/hide toggle.
- `customer-lookup`: search text restored on return from the tab history, never in the URL; delayed short-search hint; unavailable order action style; overdue badge on the record.
- `orders`: delayed short-search hint under the product field; price emphasis; add confirmation; automatic quantity saving; filters applied on change.
- `erp-sync-status`: an administrator runs a synchronization on demand and sees recent runs.
- `sales-dashboard`: the overdue count is shown as today's position outside the week area.

## Impact

- Business: fewer clicks for sellers; clearer credit restriction and overdue signals; the admin no longer waits for the scheduler after a fix in the ERP.
- Security and privacy: the password never enters the URL, storage or console, and is masked again after each attempt. The customer search text (a name, code or CNPJ of a customer company) stays out of the URL, copied links and local or session storage; it lives only in the state of the tab's history entry, can come back when the browser restores the tab, and never applies to another user (see `fix-portal-review-findings`).
- API contract: no change. Uses `POST /api/v1/erp-sync/run` (200 completed/interrupted/cooling_down, 409 already_running, 502 failed, 401, 403) and `GET /api/v1/erp-sync/runs` as published by the API.
- Code: `src/features/auth`, `src/features/customer-lookup`, `src/features/orders`, `src/features/erp-sync-status`, `src/features/sales-dashboard`, `src/shared` (button unavailable style, short-search hint), and the matching routes in `src/app/routes`.
