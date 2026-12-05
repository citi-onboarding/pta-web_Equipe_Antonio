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

- `ApiError` carries the response headers, because the price quote of a conflict exists only there (ADR-0010).
- The `orders` feature gains the submit and retry requests (90 seconds), schemas for their answers, a mapping from each answer to a typed outcome without the error body, and sample sending that makes no request.
- One hook at the order route owns send, price confirmation and retry behind one lock; another follows an order that is being sent and keeps the last confirmed order through transient read failures.
- The order page gains the send area: button, block notices, price review, retry and the delay notice. Sending waits while a quantity field differs from the saved quantity.
- The order detail reads the optional `erpOrderNumber` and `isOwner`.
- The notice saying that drafts are not sent yet is gone from the draft editor, the order list and the customer record.

## Resulting behavior

- `Enviar ao ERP` sends the seller's own draft once; a success shows `Enviado ao ERP · nº N`, and says so when the ERP applied other prices.
- A block shows its reason, with the figures for the credit limit; no control forwards the order to finance.
- Changed prices are listed in the page and sent only after `Confirmar preços e enviar`.
- A failed delivery shows `Erro de envio` with a manual `Tentar de novo`; an ERP refusal shows its reason and keeps the draft editable.
- After an uncertain or unavailable answer the controls wait for a successful read.
- An order being sent is read every 5 seconds for up to 125 seconds, also after a reload; then reading stops and a delay notice offers a new read.
- Only a seller with the customer's credit who is not reported as someone else's gets the send controls.
- Apart from the ERP refusal reason, no server text reaches the screen, and an unexpected answer is reported with its status only.

## Impact

- Routes and components: `/pedidos/:id` gains the send area; Meus pedidos and the customer record lose a notice. No new route.
- API: consumes `POST /api/v1/orders/{id}/submit` and `/retry` and reads `erpOrderNumber` from the order detail. `isOwner` is read when present; the back-end does not provide it yet.
- Shared code: `ApiError` has a new `headers` field; existing callers are unchanged.
- Environment, dependencies, native build: none.
- Compatibility: works against a back-end that sends neither `erpOrderNumber` nor `isOwner`.
- **Release condition:** `ERP_ORDER_WRITES` must be on in the production back-end before this portal version is published. While it is off every send answers `503`, and sellers no longer see the old notice.

## Validations executed

Run on 2026-12-05 with Node 22 on the code of this change.

- `pnpm format:check`: `All matched files use Prettier code style!`
- `VITEST_MAX_WORKERS=2 pnpm verify` (typecheck, lint, tests, `openspec validate --all --strict`, skills check): `Test Files 90 passed (90)`, `Tests 1265 passed (1265)`, `Totals: 9 passed, 0 failed (9 items)` with the change still active, and 8 of 8 after it was archived.
- `pnpm test:coverage --maxWorkers=2`: `Tests 1265 passed (1265)`; all files 97.73% statements, 95.18% branches, 98.21% functions, 98.4% lines.
- `pnpm build`: passed (`✓ built`), with the existing warning about chunks above 500 kB.
- `CI=true pnpm test:e2e`: `176 passed (6.3m)`, no flaky test.
- `openspec validate add-order-submission --strict`: `Change 'add-order-submission' is valid`.
- Screenshots of the sample send paths at 390 px and 1280 px in light and dark schemes were reviewed.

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
- Until the back-end sends `isOwner`, a seller who can read a colleague's draft sees the button and gets `Você não pode enviar este pedido.`
- The price quote and the changed-prices warning do not survive a reload.
- The delay notice, the failed-read notice and the unsaved-quantity lock cannot be reached with sample orders; they are covered by integration tests, not by screenshots.
- Real sending depends on the deployed back-end with submit and retry and with `ERP_ORDER_WRITES` on.
