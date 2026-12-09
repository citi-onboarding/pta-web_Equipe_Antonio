## Why

The approved prototype ("DistriLux · Alam", Portal web, captures 06–07, 14 and 39) gives the manager and finance a short list of what needs them this week, a weekly summary they can paste, a prepared message to the seller and counters in the menu. Part B1 (web #53) shipped the dashboard without them. This is part B3 of the "portal igual ao protótipo" plan, without the churn-risk pieces, which wait for S3-05 (web #47). The same pull request closes the small findings left by the reviews of #45 and #53.

## What Changes

- `/painel` gains `Pautas da semana` as the first card of `Detalhes da semana`: up to five matters, grouped by customer and ordered (notice deadline passed, two signals, notice deadline near, overdue receivables, order waiting for finance). The manager's matters come from contracts and overdue customers; finance's from overdue customers and the finance queue. Finance never requests contracts. Each matter shows its chips, the customer and seller, a sentence from the data, `Falar com <seller>`, `Já tratei` and `Ver ficha`, and the card counts `<n> de <N> tratados`. `Já tratei` lives only in the open page.
- The dashboard subtitle reads `<N> assuntos pedem a sua atenção.` (or `1 assunto pede a sua atenção.`) only when the matters loaded and there is at least one.
- `Resumo da semana`, a button in the heading, opens a window with an editable text built only from the figures on the page and `Copiar resumo`, which copies it and says whether it worked.
- `Falar com <seller>` opens a window with an editable message that names only the company and the subject (no CNPJ, amounts, contract or receivable numbers) and a link that opens WhatsApp in a new tab with that text and no phone number. The portal sends nothing by itself.
- The menu shows how many customers are overdue next to `Clientes em atraso` (seller, own portfolio) and how many orders wait next to `Fila do financeiro` (finance and manager). Loading, a failure or zero show no number.
- The week detail cards fade their last row when their list continues in the window; a normal band whose first quartile is negative is drawn from the baseline to its third quartile.
- The order editor's `Voltar para Ficha do cliente` link is specified.
- The console error reporter writes only safe fields (name, a fixed message, status, a problem code), never a response body or an API-provided message.

In scope: the dashboard page, the menu, the error reporter and the specs and tests they need. Also in this pull request, without spec changes: Node.js 22 pinned for local, CI and production builds; a Playwright job in CI; tests that waited a fixed time now wait for a condition; browser tests that claimed keyboard navigation now move with `Tab`; the flaky order editor browser test waits for the save to settle; the sign-in card shadow becomes a theme token.

Out of scope: every churn-risk piece (`Risco alto` chips, the risk counter, `Hoje · risco de perda`, the risk line of the summary), which waits for S3-05 (#47) and the back release of `churn-risk`; the `Contratos` counter (S3-10, another rule); the manager's customer record (B4); a stored `Já tratei` (the API has no place for it); a phone number in the WhatsApp link (the data has none); the first name in the greeting and in the signature of the message (the session has only e-mail and role).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sales-dashboard`: weekly matters, the subtitle, the weekly summary, the message to the seller, the fading card lists, the band with a negative first quartile, and the routes each role's dashboard requests.
- `portal-navigation`: counters in the menu, and error reports without response content.
- `orders`: the editor's link back to the customer record.

## Impact

- **Business:** the manager and finance see, on opening the portal, the few customers that need a call this week and can hand them to the seller without retyping. The counters show waiting work from any page. Everything comes from figures the API already returns; nothing is estimated.
- **API contract:** unchanged. The manager's dashboard adds `GET /api/v1/contracts` (MANAGER only); finance's adds `GET /api/v1/finance-queue` (FINANCE and MANAGER). The menu reads `GET /api/v1/sales-dashboard/overdue-customers` for a seller and `GET /api/v1/finance-queue` for finance and the manager, the same queries and cache entries their pages use. No role requests a route that answers it `403`.
- **Security and privacy:** the WhatsApp text travels in the address of an external service, so its first version carries no CNPJ, amount, contract or receivable number; what the person adds is their choice. `Já tratei` and the texts stay in page memory, never in browser storage, and go away with the page and on sign-out. The error reporter no longer writes response bodies or API messages to the console. Sample names stay invented.
- **Code:** `src/app/routes/dashboard-page.tsx`, new modules under `src/app/dashboard/`, `src/app/layouts/portal-menu.tsx`, `src/app/router.tsx`, `src/shared/ui/navigation-link.tsx`, `src/shared/ui/icon.tsx`, `src/shared/lib/report-error.ts`, `src/features/sales-dashboard` (fade and band), `src/shared/styles/globals.css`, the shared MSW handlers and the tests. No new package or public setting.
