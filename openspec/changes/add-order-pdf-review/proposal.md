## Why

Sellers currently see a classified order PDF but must retype its products. S3-06 lets the seller request the S3-03 draft and review the extracted lines and printed prices inside the existing order editor before the usual submission.

## What Changes

- Offer draft creation only for a seller viewing a classified order with an identified customer, with pending and failure states that keep the triage visible.
- Open the created draft in the existing editor, showing its source PDF name, lines requiring review or unmatched, and differences between printed and ERP prices.
- Validate both API responses against the S3-03 contract; offer corresponding example behavior under the existing source settings.
- Keep the printed price out of all draft totals and preserve the seller's separate submit action.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `document-triage`: A seller can request a draft from an eligible classified order.
- `orders`: The draft editor displays imported line review and price context.

## Impact

The web consumes S3-03's POST `/api/v1/document-triage/{id}/order-draft` and GET `/api/v1/orders/{id}/import-lines` (already merged on the backend `develop` branch via PR #53). It does not add a backend route or expose a model key. The backend remains responsible for ownership, portfolio checks, idempotency, catalog pricing and storage. A returned PDF name is absent from the GET contract, so the source banner uses the name carried from the triage navigation; imported lines remain readable after a reload. Live integration against the backend environment can be validated whenever both services run together. Extraction and F25 comparison are out of scope.
