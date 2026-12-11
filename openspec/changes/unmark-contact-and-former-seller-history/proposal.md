## Why

Unchecking a churn contact was kept only in one browser, so other devices and users still saw the customer as contacted. The customer history also showed a former seller the overdue total, the `Em atraso` badge and late payments that the customer record hides from them.

## What Changes

- Unchecking a contact on `Clientes em risco` calls `DELETE /api/v1/churn-risk/{customerCode}/contact` (back PR #91) and refreshes the list; the browser-only override and its notice are removed, and the old `localStorage` key is deleted when the page loads.
- The customer history follows the same access rule as the customer record: a former seller sees no overdue total, `Em atraso` badge, late-payment line or overdue facts in the message to the current seller.
- Out of scope: any risk cycle that clears contacts on its own.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `churn-risk`: Unmark a recorded contact on the server.
- `customer-lookup`: The customer history hides the customer's standing from a former seller.

## Impact

Needs the back with the unmark route (`openapi.json` with `DELETE /api/v1/churn-risk/{customerCode}/contact`). No new dependency. No personal data in storage; the old `localStorage` key is removed.
