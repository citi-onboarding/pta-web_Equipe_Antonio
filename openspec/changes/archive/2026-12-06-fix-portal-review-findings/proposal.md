## Why

An independent check of PR #36 before the merge found four problems, and the manager authorized fixing them on 05/12/2026. User A's customer search could reach user B in the same tab through the back button. The documents claimed the search goes away when the tab is closed, but browsers can restore a closed tab with its history state. A second add of the same product was not announced. The add and remove buttons flashed as unavailable during each automatic save.

## What Changes

- Customer search: each history entry carries the signed-in user's id (never the token); the list and the record's `← Clientes` ignore an entry without it or with another user's id.
- Documents: the search stays in the tab's history, never in the address or copied links; it can come back when the browser restores the tab; it never applies to another user.
- Order editor: every confirmed add is announced, even the same product twice; during a save the add and remove buttons keep their look, show `aria-busy` and ignore clicks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `customer-lookup`: history state tied to the signed-in user.
- `auth`: the user-change rule covers the back button.
- `orders`: repeated add announcement; buttons that wait during a save.

## Impact

- Privacy: closes the path from A's history entry to B's screen. The user id in history state is an opaque identifier, not a credential.
- API contract: none.
- Code: `src/app/customer-search-memory.ts`, `src/app/navigation.ts` (`PortalUser.id`), `src/app/router.tsx`, `src/app/routes/customers-page.tsx`, `src/app/routes/customer-detail-page.tsx`, `src/app/routes/order-detail-page.tsx`, `src/shared/ui/button.tsx` (`busy`), `src/features/orders/components/order-editor.tsx`, `product-search.tsx`, `order-items-table.tsx`.
