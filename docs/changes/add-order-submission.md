---
change_id: add-order-submission
date: 2026-12-05
status: in-progress
owners: [Bruno]
tags: [orders, erp, credit, security]
related_adrs: [ADR-0010]
openspec_change: openspec/changes/archive/2026-12-05-add-order-submission/
---

# S2-06 Send an order to the ERP from the portal

## Objective

Let a seller send an order draft to the ERP from the portal and always see the real outcome, without the browser ever sending or resending anything on its own.

## Change made

- `ApiError` carries the response headers, because the price quote of a conflict exists only there (ADR-0010 of this web repository; the back-end has its own, unrelated ADR-0010).
- The `orders` feature gains the submit and retry requests (90 seconds), schemas for their answers, a mapping from each answer to a typed outcome without the error body, and sample sending that makes no request.
- One hook at the order route owns send, price confirmation and retry behind one lock; another follows an order that is being sent and keeps the last confirmed order through transient read failures.
- The order page gains the send area: button, block notices, price review, retry and the delay notice. Sending is locked while a quantity field differs from the confirmed quantity or a typed quantity is not confirmed yet by the automatic save of #36, and it waits while items are being saved.
- The order detail reads the optional `erpOrderNumber` and `isOwner`; a seller reported as not the owner gets the read-only detail instead of the editor.
- The public build variable `VITE_ORDER_SUBMISSION` (`off` by default, `on`) turns sending on for real orders. While it is `off`, the notice saying that drafts are not sent yet stays in the draft editor, Meus pedidos and the customer record, and no send control appears. Sample orders always demonstrate sending.
- `Tentar de novo` waits 30 seconds after a send error; an ERP refusal marks the refused products in their lines; a credit block opened later says which credit decided it.
- Leaving a draft while a quantity is not saved waits for the save, with a choice to stay or leave without saving.

## Resulting behavior

- `Enviar ao ERP` sends the seller's own draft once; a success shows `Enviado ao ERP · nº N`, and says so when the ERP applied other prices.
- A block shows its reason, with the figures for the credit limit; no control forwards the order to finance.
- Changed prices are listed in the page and sent only after `Confirmar preços e enviar`.
- A failed delivery shows `Erro de envio` with a manual `Tentar de novo`, available 30 seconds after the failure; an ERP refusal shows its reason, marks the refused products with `Recusado pelo ERP` and keeps the draft editable.
- After an uncertain or unavailable answer the controls wait for a successful read. A 503 without a problem type says that nothing was sent and points to the usual channel.
- An order being sent is read every 5 seconds for up to 125 seconds from when the server started sending, also after a reload; then reading stops and a delay notice offers a new read.
- With `VITE_ORDER_SUBMISSION` absent or `off`, real orders behave as before this change: the not-sent notice and no send control.
- Only a seller with the customer's credit who is not reported as someone else's gets the send controls.
- Apart from the ERP refusal reason, no server text reaches the screen, and an unexpected answer is reported with its status only.

## Impact

- Routes and components: `/pedidos/:id` gains the send area when sending is on; Meus pedidos and the customer record lose the not-sent notice only when it is on. No new route.
- API: consumes `POST /api/v1/orders/{id}/submit` and `/retry` and reads `erpOrderNumber` from the order detail. `isOwner` is read when present; the back-end adds it in back PR #37 (S2-06.2).
- Shared code: `ApiError` has a new `headers` field; existing callers are unchanged.
- Environment: new `VITE_ORDER_SUBMISSION` in the schema, `.env.example`, `Dockerfile` and README, `off` by default; the browser tests build with `on`. Dependencies, native build: none.
- Compatibility: works against a back-end that sends neither `erpOrderNumber` nor `isOwner`.
- **Release:** this version can be published with `VITE_ORDER_SUBMISSION` absent or `off` while `ERP_ORDER_WRITES` is off. To turn sending on: first `ERP_ORDER_WRITES=on` on Railway, then `VITE_ORDER_SUBMISSION=on` on Vercel and a redeploy. In the opposite order every send answers `503`.

## Validations executed

Run on 2026-12-05 with Node 22 on the code of this change, before the review: `pnpm verify` with 1265 tests, coverage 97.73% statements, `CI=true pnpm test:e2e` with 176 passed.

Run again on 2026-12-06 with Node 22 after the review corrections, on the base with `develop` at `dda091d`:

- `pnpm format:check`: `All matched files use Prettier code style!`
- `VITEST_MAX_WORKERS=2 pnpm verify` (typecheck, lint, tests, `openspec validate --all --strict`, skills check): `Test Files 94 passed (94)`, `Tests 1415 passed (1415)`, `Totals: 8 passed, 0 failed (8 items)`.
- `pnpm test:coverage --maxWorkers=2`: `Tests 1415 passed (1415)`; all files 97.22% statements, 95.01% branches, 97.89% functions, 98.14% lines.
- `pnpm build` with `VITE_ORDER_SUBMISSION` absent, `off` and `on`: passed each time (`✓ built`), with the existing warning about chunks above 500 kB.
- `CI=true pnpm exec playwright test --project=chromium --retries=0`, one file at a time: `e2e/order-submission.spec.ts` 8 passed (each test twice), `e2e/order-editor.spec.ts` 5 passed, `e2e/order-list.spec.ts` 8 passed.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-add-order-submission/proposal.md)
- [Specification delta](../../openspec/changes/archive/2026-12-05-add-order-submission/specs/orders/spec.md)
- [Design](../../openspec/changes/archive/2026-12-05-add-order-submission/design.md)
- [Tasks](../../openspec/changes/archive/2026-12-05-add-order-submission/tasks.md)
- [ADR-0010](../adr/0010-response-headers-on-api-errors.md)

## Usage

A seller opens a draft at `/pedidos/:id` and activates `Enviar ao ERP`. With sample orders (`VITE_ORDERS_SOURCE` and `VITE_CUSTOMER_LOOKUP_SOURCE` set to `example`), the product `EX-P-002` asks to confirm a new price, `EX-P-003` fails the first delivery, and a total above the available amount is blocked.

## Implementation notes

- A reload during the server's checks before it records the send reads a draft and leaves the button usable; the server then answers that the order is already being sent and the page follows it.
- Until back PR #37 is deployed, a seller who can read a colleague's draft sees the editor and the button, and the server refuses them.
- A better switch, once sending is on, is a flag on `GET /orders/{id}` saying whether the back-end sends; it needs a back-end task.
- The refused-product marks disappear after the next item change or a reload; the last refusal reason stays in the history.
- The price quote and the changed-prices warning do not survive a reload.
- The delay notice, the failed-read notice and the unsaved-quantity lock cannot be reached with sample orders; they are covered by integration tests, not by screenshots.
- Real sending depends on the deployed back-end with submit and retry, with `ERP_ORDER_WRITES` on, and on `VITE_ORDER_SUBMISSION=on`.
