## Why

Sellers need to answer customers about order progress during a conversation, and managers and finance need visibility across the team.

## What Changes

- Add a paginated order list with customer and status filters and a seller filter for managers and finance.
- Add read-only detail with items, credit when available, and status history with notes.
- Keep draft editing available to sellers and retain server-side order authorization.
- Order actions, the finance queue, and backend changes are outside this change.

## Capabilities

### New Capabilities

- `orders` adds list and detail requirements to the in-progress order editor capability.

### Modified Capabilities

None in the archived baseline. The in-progress editor and navigation deltas are synchronized separately.

## Impact

The Web portal consumes the S2-08 list and detail contracts from Back commit `7e14015`. Protected requests use the authenticated client, and order data stays out of persistent browser storage.
