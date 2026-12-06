## Why

A seller can assemble an order draft but cannot send it: the portal still tells them to use the usual channel, so the order is typed again into the ERP and nobody sees why an order is blocked. The back-end now offers submit and retry (S2-05), so the portal can send the order and show every outcome (US-006, US-007; task S2-06).

## What Changes

- A seller sends a draft to the ERP with `Enviar ao ERP`; the control is locked while a send runs, while a quantity typed for the automatic save of #36 is not confirmed and while the draft is empty, and it waits while items are being saved.
- Every outcome has its own message: sent with the ERP number, ERP prices differing from the confirmed ones, blocked by credit or customer situation, changed prices confirmed inside the page, send failure with a manual retry available 30 seconds after the failure, ERP refusal with its reason and the refused products marked in their lines, and uncertain or unavailable answers.
- An order being sent is read again until it settles, for a limited time, including after a reload; nothing is ever sent or resent without a click.
- Only the owner seller gets send, confirm and retry controls, and a seller the server reports as not the owner gets the read-only detail instead of the editor.
- Leaving the draft while a quantity is not saved waits for the save, with a choice to stay or leave without saving.
- Sample orders reproduce the send outcomes without any request.
- **Switch:** only the back-end decides (06/12/2026). Sending is on for a real order only when its detail carries `submissionEnabled` `true` (back PR #46, `true` while `ERP_ORDER_WRITES=on`); `false` or an absent field means off. While it is off, the draft editor keeps the notice saying that drafts are not sent yet and no send control appears. The customer record and Meus pedidos do not carry the field and keep the notice for sellers with real orders. Sample orders carry `true` and always demonstrate sending. The portal can therefore be published before the back-end; turning sending on or off is `ERP_ORDER_WRITES` on Railway and a back-end restart, with no portal redeploy.

Out of scope: forwarding to finance and the finance queue (S2-25), the order list beyond the sample row's ERP number and the not-sent notice, a way back from `CREDIT_BLOCKED` or `SEND_ERROR` to a draft, discounts, metre conversion, price or credit calculation in the browser outside sample data, persisting the price quote across reloads, background sending, and any change to the back-end or mobile repositories.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orders`: sending and retrying an order, its outcomes and follow-up, who controls it, sample behavior, the editor after a send, order read failures while a send is followed, leaving with a pending quantity, and the server flag that keeps the not-sent notice while sending is off.

## Impact

- Business: the order reaches the ERP without retyping (the North Star metric); the seller learns at once why it did not (RN-01, RN-02, RN-03, RN-05).
- Security: high risk. The server decides eligibility, credit, prices and ownership; the browser validates every answer, shows no server text other than the ERP refusal reason the portal back-end builds, logs no error body, and never resends on its own (RN-07).
- API contract: consumes `POST /api/v1/orders/{id}/submit` and `/retry` and the `erpOrderNumber` of the order detail. `isOwner` on the detail is read as optional; the back-end adds it in back PR #37 (S2-06.2), and until that is deployed the credit rule and the server's 403 decide.
- Code: the `orders` feature, the order and customer routes, and the shared API error, which starts carrying the response headers because the price quote exists only there. It reads `submissionEnabled` from the order detail (back PR #46); no new build variable, dependency or route.
