---
change_id: add-finance-approval
date: 2026-12-06
status: in-progress
owners: ["Bruno Rodrigues"]
tags: [orders, finance, credit, portal-navigation]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-06-add-finance-approval/
---

# S2-25 Forward a credit-blocked order to finance and decide it in the finance queue

## Objective

An order above the customer's credit limit was discussed by phone, with no record of who released it. This change gives the portal the whole path: the owner seller forwards a credit-blocked order with a justification, and FINANCE or MANAGER approve or reject it from the "Fila do financeiro".

## Change made

- **Forwarding.** The order page of the owner seller shows `Encaminhar ao financeiro` only while the order is `CREDIT_BLOCKED`, with credit information and `isOwner` not false, whether or not sending is enabled (forwarding makes no ERP call). It opens a `Justificativa` field in the page (10 to 500 characters, checked on the trimmed text) and, once forwarded, the page shows `Aguardando financeiro`.
- **Queue.** `/fila-do-financeiro` lists the orders waiting for finance, oldest first, with customer, seller, total, available limit, excess, justification and waiting time. The waiting time is computed on the page from `forwardedAt`; the page reads again when it opens, after each decision and on `Atualizar`, with no polling.
- **Decisions.** `Aprovar` (optional `Quem autorizou`, up to 120 characters) and `Recusar` (reason of 10 to 500 characters) confirm inside the row, with no browser dialog. One decision runs at a time on the page, and nothing is repeated by itself: after an answer that may have reached the server (network error, timeout, 500, 502, 504 or a body outside the contract) every decision waits for a new successful read of the queue. The lock lives in the query cache, so it holds when the approver leaves the page and comes back.
- **Navigation.** `navigation.financeQueue.roles` is `["FINANCE", "MANAGER"]`; the menu and the route derive from it.
- **Rejection reason.** The order page shows `Recusado pelo financeiro: <reason>` to every reader.
- **Sources.** The four calls (`forward`, `financeQueue`, `approve`, `reject`) are methods of `OrderSource`, behind the existing `VITE_ORDERS_SOURCE`. The sample source answers in the shape of the API contract, with the same errors and roles, parsed with the same Zod schemas, and writes history entries without an approver name.
- **Errors.** A failure becomes a fixed Portuguese message (`lib/finance-problems.ts`). The only server text that reaches the screen is the Portuguese `detail` of an ERP refusal; `reportError` receives only the status.
- **Contract.** Written against the real back contract (back S2-07), read from its `openapi.json`: `200` bodies, typed `409`, `422`, `429` and `503`. No `202` exists.
- **Related fix.** The orders list lost a filter when two controls changed the address before the page rendered again (a typed seller that settled as a customer was chosen). Filter changes now build on the latest filters instead of those of the last render (`orders-page.tsx`, `orders-filters.tsx`). It was a defect of S2-09 that the coverage run exposed; it is a separate commit and can be moved to its own pull request.

## Resulting behavior

- The owner seller sees the forward button only for a limit-only block; never for a draft blocked by an overdue title or a customer that is not active, nor for a manager, a finance user, a seller who is not the owner, or an order without credit information.
- A text of fewer than 10 or more than 500 characters shows its message next to the field and sends nothing; the sending button locks from the first click, and a double click or Enter twice sends one request.
- Forward errors (`409 order-not-forwardable`, 403, 404, 400, 503, network, contract) show a fixed message, reread the order and send once.
- A forward after a blocked send on the same page leaves only `Aguardando financeiro`.
- FINANCE and MANAGER read the queue with money through the shared formatter (`R$ 0,00` for a zero excess, a minus sign for a negative available limit), the justification as plain text and a `<time>` with the Recife date and time. States: `Carregando a fila…`, `Nenhum pedido aguardando o financeiro.` and `Não foi possível carregar a fila.` with `Tentar de novo`; an invalid answer shows the error and no row.
- Approving sends `{authorizedBy}` only when it is not empty after trimming; rejecting sends `{reason}`; no amount, price or total is ever sent. The result is announced once, and the row leaves after the queue is read again.
- `409 order-not-awaiting-finance` (and `order-being-sent` on approve) shows `Este pedido já foi decidido.`; `customer-not-eligible` lists one line per reason and keeps the row; an ERP refusal shows its detail and says the order went back to draft.
- SELLER and ADMIN who type `/fila-do-financeiro` get the no-access page and no request to the queue is sent; MANAGER and FINANCE see the menu entry and the page.
- In the sample source a blocked draft can be forwarded, approved (number 70002 first) or rejected, and the seller reads the outcome on the order, with no request to orders or to the queue.

## Impact

- **Routes and navigation:** `/fila-do-financeiro` now has content and opens to MANAGER as well; the MANAGER menu gains `Fila do financeiro`. SELLER and ADMIN stay out.
- **Components and flows:** the order page gains the forward panel and the finance notices; `OrderSource` gains four methods.
- **API:** the web now calls `POST /api/v1/orders/{id}/forward`, `GET /api/v1/finance-queue`, `POST /api/v1/orders/{id}/approve` and `POST /api/v1/orders/{id}/reject`. **Release condition:** the back with S2-07 (back PR #38) must be deployed before this web, and `ERP_ORDER_WRITES` must be on in production for approvals to reach the ERP; with it off, approving answers an untyped `503` and the order stays in the queue.
- **Environment:** no new variable and no new dependency.
- **Compatibility:** no breaking change. The approver has no name in the order history (the back identifies FINANCE and MANAGER only by role), so the web shows the role.
- **Risk:** high (credit approval). Mitigations: strict one-decision-at-a-time locking, no automatic retry, no server text on screen, console or error report, validated responses.
- **Outside the change:** the orders list fix above touches `orders-page.tsx` and `orders-filters.tsx`.

## Validations executed

Run with Node 22 and `VITEST_MAX_WORKERS=2`, on commit `192f2fd` unless stated.

- `pnpm format:check` → `All matched files use Prettier code style!`
- `pnpm verify` (`tsc --noEmit`, `eslint .`, `vitest run`, `openspec validate --all --strict`, `skills:check`) → `Test Files 112 passed (112)`, `Tests 1735 passed (1735)`, `Totals: 10 passed, 0 failed (10 items)`, 17 skills mirrored, openspec skills in both targets.
- `pnpm test:coverage` → `Test Files 112 passed (112)`, `Tests 1735 passed (1735)`; all files 97.51% statements, 94.93% branches, 98.22% functions, 98.24% lines.
- `pnpm build` → `tsc --noEmit` and `✓ built in 1.12s`.
- `openspec validate add-finance-approval --strict` → `Change 'add-finance-approval' is valid`.
- `pnpm test:e2e` → `203 passed (8.1m)` on commit `2c96fde`. The later commit `192f2fd` changes the orders list; the end-to-end suite is rerun by the gate 2 checks before the pull request.
- Visual check of a 500-character justification without spaces and a 96-character customer name at 390 and 1280 px, light and dark, against a temporary API-mode build with the API simulated by Playwright routes (not committed): no horizontal scroll, text wraps inside its column.

Before the fix to the orders list, `pnpm test:coverage` failed on one test of that list (`applies a seller after a pause…`), and it failed the same way on the base `a548292`; the regression test added by the fix reproduces the cause without depending on timing.

## Related artifacts

- Proposal: `openspec/changes/archive/2026-12-06-add-finance-approval/proposal.md`
- Specs: `openspec/changes/archive/2026-12-06-add-finance-approval/specs/orders/spec.md` and `specs/portal-navigation/spec.md`
- Design: `openspec/changes/archive/2026-12-06-add-finance-approval/design.md`
- Tasks: `openspec/changes/archive/2026-12-06-add-finance-approval/tasks.md`
- Related ADRs: Not applicable. The ADR decision was evaluated against `docs/adr/README.md`: the change adds no durable system boundary or data contract (the web consumes a contract the back already owns), no dependency or infrastructure provider, and no new security or compatibility invariant (locking after an uncertain answer and never showing a server body follow what the send flow already does); the one-decision-at-a-time rule is a local and reversible choice of this page, and no recurring disagreement was resolved. The choices are recorded above instead.

## Usage

Sample source: with `VITE_ORDERS_SOURCE=example` and `VITE_CUSTOMER_LOOKUP_SOURCE=example`, open `/clientes/EX-C-9005`, create a draft with 9999 units of `Cabo de demonstração`, send it (the sample limit blocks it) and use `Encaminhar ao financeiro`; the seeded `Elétrica Zimbro Ltda` order is already waiting in the queue for a FINANCE or MANAGER user. API source: sign in as the seller who owns a `CREDIT_BLOCKED` order, and as FINANCE or MANAGER for the queue.

## Implementation notes

- The sample store lives in the tab's query cache and is cleared at sign-in and sign-out, so a sample flow across roles is covered by a test that shares one cache, not by a user flow.
- Texts counted in JavaScript `.length` after trimming match the back's Zod counts, so an accepted text cannot get a 400 for length.
- Known limit: the queue has no pagination, filters or search, and the rows do not link to the order.
