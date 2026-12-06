## Why

An order above the customer's credit limit is discussed by phone today, with no record of who released it. The back already exposes the forward, queue, approve and reject routes (S2-07); the portal needs the screens that use them, so the seller forwards a credit-blocked order with a justification and FINANCE or MANAGER decide it in the "Fila do financeiro".

## What Changes

- The order page of the owner seller shows `Encaminhar ao financeiro` only while the order is `CREDIT_BLOCKED`; it opens an inline justification field (10 to 500 characters) and, after sending, the page shows `Aguardando financeiro`.
- `/fila-do-financeiro` stops being a title-only page: it lists orders waiting for finance (customer, seller, total, available, excess, justification, waiting time), oldest first.
- FINANCE and MANAGER approve (optional `Quem autorizou`, up to 120 characters) or reject (reason, 10 to 500 characters), each with an inline confirmation and one decision at a time.
- The `Fila do financeiro` menu entry and route are also available to MANAGER; SELLER and ADMIN stay out.
- The seller reads the rejection reason on the order page.
- The sample source mirrors the four routes, errors included, behind the existing `VITE_ORDERS_SOURCE`.
- The sentence "No control to forward the order to finance SHALL exist." of the blocked-send requirement is replaced.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orders`: forward control, finance queue, approve and reject, rejection reason, sample source, and the modified blocked-send requirement.
- `portal-navigation`: `Fila do financeiro` for MANAGER and its content page.

## Impact

- `src/features/orders` (api, types, lib, queries, components), `src/app/routes/finance-queue-page.tsx`, `order-detail-page.tsx`, `router.tsx`, `navigation.ts` and their tests; e2e specs that list the MANAGER menu.
- Depends on back S2-07 (forward, finance-queue, approve, reject); the back must be deployed before this web. No new environment variable and no new dependency.
