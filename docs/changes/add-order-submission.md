---
change_id: add-order-submission
date: 2026-12-05
status: in-progress
owners: [Bruno]
tags: [orders, erp, credit, security]
related_adrs: [ADR-0010, ADR-0011]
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
- Only the back-end decides whether real orders are sent (decision of 2026-12-06): the order detail reads `submissionEnabled` (back PR #46), `true` only while the back-end has `ERP_ORDER_WRITES=on`. An absent field, as from a back-end without PR #46, counts as `false`. While it is `false`, the draft editor keeps the notice saying that drafts are not sent yet and no send, retry or follow-up appears. The customer record and Meus pedidos do not carry the field, so for real orders they keep the notice for sellers. Sample orders come with `submissionEnabled: true` and always demonstrate sending. The build variable `VITE_ORDER_SUBMISSION` of the first review was removed.
- `Tentar de novo` waits 30 seconds after a send error; an ERP refusal marks the refused products in their lines; a credit block opened later says which credit decided it.
- Leaving a draft while a quantity is not saved waits for the save, with a choice to stay or leave without saving.
- Second review (2026-12-06): each activation, and each answer that the order is already being sent, is remembered in `sessionStorage` with the order id, the user id and the start time only, until an answer or a read says how the send ended, or its 125-second follow-up runs out. What the page saw of the order (status and counts at the activation, whether `SENDING` or that answer was seen) stays in the page memory and goes with a reload; after a reload a `DRAFT` or `SEND_ERROR` read is held until the follow-up ends. The entry is ignored for any other user and cleared on sign-out, when the session is rejected, when a sign-in fails and when another user signs in. `requestBlob` reads a refused file like `request`: its body is bounded by the timer and a `401` runs the unauthorized hook outside it, even when the body stalls. The follow-up judges only reads answered since it started. An answer that locks sending until a read keeps that lock in the query cache, so it also holds when it arrives after the seller left and reopened the order.
- Second review (2026-12-06): the shared JSON client keeps its timer armed until the body is read, so the 90 seconds of a send cover a body that stalls (ADR-0011).

## Resulting behavior

- `Enviar ao ERP` sends the seller's own draft once; a success shows `Enviado ao ERP · nº N`, and says so when the ERP applied other prices.
- A block shows its reason, with the figures for the credit limit; no control forwards the order to finance.
- Changed prices are listed in the page and sent only after `Confirmar preços e enviar`.
- A failed delivery shows `Erro de envio` with a manual `Tentar de novo`, available 30 seconds after the failure; an ERP refusal shows its reason, marks the refused products with `Recusado pelo ERP` and keeps the draft editable.
- After an uncertain or unavailable answer the controls wait for a successful read. A 503 without a problem type says that nothing was sent and points to the usual channel.
- An order being sent is read every 5 seconds for up to 125 seconds from when the server started sending, also after a reload; then reading stops and a delay notice offers a new read.
- A send the tab is following stays followed and locked after leaving and reopening the order, and after a reload, also during the server's checks before the order reads `SENDING`; the 125 seconds count from the activation, or from the answer that the order is already being sent. Nothing is sent again on its own.
- An answer whose body stalls ends after 90 seconds with the uncertain-send message, and sending stays locked until a read succeeds.
- With `submissionEnabled` `false` or absent, a real draft behaves as before this change: the not-sent notice and no send control. The customer record and Meus pedidos keep the notice for sellers with real orders whatever the back-end says, since neither carries the field.
- Only a seller with the customer's credit who is not reported as someone else's gets the send controls.
- Apart from the ERP refusal reason, no server text reaches the screen, and an unexpected answer is reported with its status only.

## Impact

- Routes and components: `/pedidos/:id` gains the send area when the order detail says sending is on. Meus pedidos and the customer record keep the not-sent notice for sellers with real orders. No new route.
- API: consumes `POST /api/v1/orders/{id}/submit` and `/retry` and reads `erpOrderNumber` from the order detail. `isOwner` is read when present; the back-end adds it in back PR #37 (S2-06.2). `submissionEnabled` is read when present (back PR #46) and counts as `false` when absent.
- Shared code: `ApiError` has a new `headers` field; existing callers are unchanged. The timeout of `request` now covers reading the body for every feature (ADR-0011).
- Browser storage: the key `distrilux-order-sends` in `sessionStorage`, with order ids, the user id and the start times only; never customer data, order data or a server answer. An entry with any other field is ignored. It ends with the tab and the session, and entries whose 125 seconds are over are dropped on the next change.
- Environment: none. Dependencies, native build: none.
- Compatibility: works against a back-end that sends neither `erpOrderNumber`, `isOwner` nor `submissionEnabled`; without `submissionEnabled`, sending stays off.
- **Release:** this version can be published before back PR #46; sending then stays off. To turn sending on: deploy the back-end with PR #46, set `ERP_ORDER_WRITES=on` on Railway and restart the back-end. To turn it off, set `off` and restart. The portal needs no redeploy either way.

## Validations executed

Run on 2026-12-05 with Node 22 on the code of this change, before the review: `pnpm verify` with 1265 tests, coverage 97.73% statements, `CI=true pnpm test:e2e` with 176 passed.

Run again on 2026-12-06 with Node 22 after the review corrections, on the base with `develop` at `dda091d`:

- `pnpm format:check`: `All matched files use Prettier code style!`
- `VITEST_MAX_WORKERS=2 pnpm verify` (typecheck, lint, tests, `openspec validate --all --strict`, skills check): `Test Files 94 passed (94)`, `Tests 1415 passed (1415)`, `Totals: 8 passed, 0 failed (8 items)`.
- `pnpm test:coverage --maxWorkers=2`: `Tests 1415 passed (1415)`; all files 97.22% statements, 95.01% branches, 97.89% functions, 98.14% lines.
- `pnpm build` with the build switch of that review absent, `off` and `on`: passed each time (`✓ built`), with the existing warning about chunks above 500 kB.
- `CI=true pnpm exec playwright test --project=chromium --retries=0`, one file at a time: `e2e/order-submission.spec.ts` 8 passed (each test twice), `e2e/order-editor.spec.ts` 5 passed, `e2e/order-list.spec.ts` 8 passed.

Run again on 2026-12-06 with Node 22 after the decision that only the back-end turns sending on (`submissionEnabled`):

- `pnpm format:check`: `All matched files use Prettier code style!`; `pnpm typecheck` and `pnpm lint`: no errors.
- `pnpm test:coverage --maxWorkers=2`: `Test Files 101 passed (101)`, `Tests 1504 passed (1504)`; all files 97.21% statements, 94.95% branches, 97.95% functions, 98.1% lines.
- `pnpm spec:validate`: `Totals: 9 passed, 0 failed (9 items)`; `pnpm skills:check`: passed.
- `pnpm build`: `✓ built`, with the existing warning about chunks above 500 kB.
- `CI=true pnpm exec playwright test --project=chromium --retries=0`, one file at a time: `e2e/order-submission.spec.ts` 4 passed, `e2e/order-editor.spec.ts` 5 passed, `e2e/order-list.spec.ts` 8 passed.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-add-order-submission/proposal.md)
- [Specification delta](../../openspec/changes/archive/2026-12-05-add-order-submission/specs/orders/spec.md)
- [Design](../../openspec/changes/archive/2026-12-05-add-order-submission/design.md)
- [Tasks](../../openspec/changes/archive/2026-12-05-add-order-submission/tasks.md)
- [ADR-0010](../adr/0010-response-headers-on-api-errors.md)
- [ADR-0011](../adr/0011-request-timeout-covers-the-response-body.md)

## Usage

A seller opens a draft at `/pedidos/:id` and activates `Enviar ao ERP`. With sample orders (`VITE_ORDERS_SOURCE` and `VITE_CUSTOMER_LOOKUP_SOURCE` set to `example`), the product `EX-P-002` asks to confirm a new price, `EX-P-003` fails the first delivery, and a total above the available amount is blocked.

## Implementation notes

- A reload during the server's checks of a send or a retry keeps the order followed for up to 125 seconds from the activation. If those checks end in an answer that leaves the order a draft (changed prices, another block), that answer is lost with the reload and the page waits for the follow-up time, then shows the delay notice; `Atualizar status` releases it.
- Another tab knows nothing of the send unless it was duplicated from this one, and the server still refuses a second send while one is running.
- Until back PR #37 is deployed, a seller who can read a colleague's draft sees the editor and the button, and the server refuses them.
- The customer record and Meus pedidos still tell sellers that drafts are not sent while the back-end sends, since neither the record nor the list says whether it does. Once sending is on, a follow-up either adds `submissionEnabled` to those responses in the back-end or removes the notice from those two screens.
- The refused-product marks disappear after the next item change or a reload; the last refusal reason stays in the history.
- The price quote and the changed-prices warning do not survive a reload.
- The delay notice, the failed-read notice and the unsaved-quantity lock cannot be reached with sample orders; they are covered by integration tests, not by screenshots.
- Real sending depends on the deployed back-end with submit, retry and `submissionEnabled` (back PR #46), with `ERP_ORDER_WRITES` on.
