## Why

The project manager tested PR #36 by hand on 05/12/2026 and found two more frictions after the change `adjust-portal-after-manual-test` was archived. Returning from a customer record brings the search back but opens the list at the top, far from the customer the person had opened. The order line's remove button shows the product code (`Remover P00011`), which reads as noise next to the product name.

## What Changes

- Customer search: opening a record also keeps the page's scroll position and the opened customer's code in the state of the list's history entry, next to the search term. Returning by `← Clientes` or by the browser back button restores that position after the results render, focuses the opened customer's link, and scrolls to it when the position is unknown or no longer shows it. Nothing enters the address or browser storage.
- Order editor: each line's remove button reads `Remover item`; its accessible name is `Remover item: <descrição>`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `customer-lookup`: the list position is restored on return from a record.
- `orders`: the remove button's visible text and accessible name.

## Impact

- Privacy: the scroll position and the opened customer's code join the search term in the tab's history state only; they never reach the address, copied links or local or session storage. They can come back when the browser restores the tab and never apply to another user (see `fix-portal-review-findings`).
- API contract: none.
- Code: `src/app/customer-search-memory.ts`, `src/app/routes/customers-page.tsx`, `src/app/routes/customer-detail-page.tsx`, `src/features/customer-lookup/components/customer-results-list.tsx`, `src/features/orders/components/order-items-table.tsx`, and the jsdom scroll stubs in `src/shared/testing/setup.ts`.
