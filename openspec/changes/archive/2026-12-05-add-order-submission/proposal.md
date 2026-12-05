## Why

A seller can assemble an order draft but cannot send it: the portal still tells them to use the usual channel, so the order is typed again into the ERP and nobody sees why an order is blocked. The back-end now offers submit and retry (S2-05), so the portal can send the order and show every outcome (US-006, US-007; task S2-06).

## What Changes

- A seller sends a draft to the ERP with `Enviar ao ERP`; the control is locked while a send runs, while items are unsaved and while the draft is empty.
- Every outcome has its own message: sent with the ERP number, ERP prices differing from the confirmed ones, blocked by credit or customer situation, changed prices confirmed inside the page, send failure with a manual retry, ERP refusal with its reason, and uncertain or unavailable answers.
- An order being sent is read again until it settles, for a limited time, including after a reload; nothing is ever sent or resent without a click.
- Only the owner seller gets send, confirm and retry controls.
- Sample orders reproduce the send outcomes without any request.
- The notice saying that drafts are not sent yet is removed from the draft editor, the order list and the customer record. **Release condition:** `ERP_ORDER_WRITES` must be on in the production back-end before this portal version is published.

Out of scope: forwarding to finance and the finance queue (S2-25), the order list beyond the sample row's ERP number and the removed notice, a way back from `CREDIT_BLOCKED` or `SEND_ERROR` to a draft, discounts, metre conversion, price or credit calculation in the browser outside sample data, persisting the price quote across reloads, background sending, and any change to the back-end or mobile repositories.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orders`: sending and retrying an order, its outcomes and follow-up, who controls it, sample behavior, the editor after a send, order read failures while a send is followed, and the removal of the not-sent notice.

## Impact

- Business: the order reaches the ERP without retyping (the North Star metric); the seller learns at once why it did not (RN-01, RN-02, RN-03, RN-05).
- Security: high risk. The server decides eligibility, credit, prices and ownership; the browser validates every answer, shows no server text other than the ERP refusal reason the portal back-end builds, logs no error body, and never resends on its own (RN-07).
- API contract: consumes `POST /api/v1/orders/{id}/submit` and `/retry` and the `erpOrderNumber` of the order detail. `isOwner` on the detail is read as optional until the back-end provides it.
- Code: the `orders` feature, the order and customer routes, and the shared API error, which starts carrying the response headers because the price quote exists only there. No new dependency, environment variable or route.
