## Why

Sellers currently cannot assemble an order from the customer record. S2-02 now provides a server draft and product contract, so the portal can collect quantities without asking sellers to enter prices.

## What Changes

- Enable New order for eligible seller customer records and open a protected draft editor.
- Search active products; replace saved draft lines with validated quantities; show server-confirmed prices, totals, available credit and review warnings.
- Add an API source by default and an explicitly labelled sample source for demonstration. Seller customer reads use API when orders use API; examples appear only when both sources select example.
- Keep saved drafts on the server and restore them by URL. Treat failed or invalid responses without exposing private order data.

## Capabilities

### New Capabilities

- `orders`: seller order creation, editing, reading, sample mode and failure behavior.

### Modified Capabilities

- `customer-lookup`: enable the eligible seller's New order action and coordinate its sample/API source with order assembly.

## Impact

The change affects the web customer record, a new orders feature, the app router, public environment schema and tests. It consumes the already merged S2-02 `/api/v1/orders` and `/api/v1/products` contract without changing it. The browser sends product codes and quantities, never prices, and the server continues to enforce portfolio ownership, eligibility and credit rules. No ERP key or new secret reaches the browser.
