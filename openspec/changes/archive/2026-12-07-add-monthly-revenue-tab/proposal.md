## Why

Managers and finance staff need to compare monthly revenue with the same month of the prior year, then see what accounts for the selected month's revenue without maintaining a spreadsheet (S2-29, US-015).

## What Changes

- Add the Evolução mensal dashboard tab with monthly and prior-year bars, partial-month and coverage indicators, and a pending-history notice.
- Provide keyboard and pointer month selection, a screen-reader table, and detail by seller and product category.
- Use the existing public source setting. Sample figures remain visibly labeled. Real figures use the two read-only monthly endpoints from S2-28, with runtime validation and independent failure states.
- Keep dashboard access for managers and finance. The API enforces authorization. Invalid or refused responses never become figures or expose raw error content.

In scope: monthly series, month details, responsive accessibility, tests, and verification. Out of scope: revenue calculation, backend or mobile changes, exports, deployment configuration, and redesign of the existing tabs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sales-dashboard`: compare monthly revenue and inspect its breakdown by seller and category.

## Impact

Affected areas are the sales dashboard feature, its route, the shared civil-date formatter, and dashboard tests. The portal consumes `GET /api/v1/sales-dashboard/monthly-revenue` and `GET /api/v1/sales-dashboard/monthly-revenue/{month}` with the existing session transport. No new package, public setting, or route is required.
