## Why

The ERP synchronization runs hourly, so a seller about to close an order cannot be sure of the available credit, nor tell how old the figures on screen are (US-003, task S3-13).

## What Changes

- The customer record shows when its data was obtained (`Dados de 07/12 às 10h00`).
- The record gains an `Atualizar` action that asks the portal API to refresh this one customer and then shows the new figures and time.
- A refresh that fails keeps the figures on screen with the PRD message; a refresh asked too soon shows how long to wait.
- The record contract gains the required `dataAsOf` field (ISO date-time or `null`). **BREAKING** against an API without the S3-13 back-end change, which must be deployed first.
- The invented sample source can be refreshed too.

**Impact on business:** the seller checks the limit right before an order instead of waiting for the next synchronization.

**Impact on security:** the browser calls only the portal API (RN-14); the ERP key, the portfolio rule (RN-08), the two-minute limit and the ERP read budget (RN-15) stay on the server. The portal shows nothing from a response that does not match the contract.

**Impact on the API contract:** consumes `POST /api/v1/customers/{code}/refresh` (no body) and its `200`, `404`, `429 customer-refresh-too-soon` and `503 customer-refresh-unavailable` answers, plus `dataAsOf` on `GET /api/v1/customers/{code}`.

**In scope:** the data time, the refresh action and its messages on the customer record.

**Out of scope:** refreshing several customers or search results, manual synchronization, polling or automatic refresh, a client-side countdown or lock, a former-seller view of the record, the global synchronization badge, order screens, and the default request timeout.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `customer-lookup`: the record states the time of its data and can be refreshed on demand; a failed refresh keeps the figures.

## Impact

- `src/features/customer-lookup` (types, api, queries, record header), `src/app/routes/customer-detail-page.tsx`, `src/shared/lib/datetime.ts`.
- Test fixtures that build a customer record, and `e2e/customer-lookup.spec.ts`.
- No new dependency, route or environment variable.
- Open pull request #45 (S2-27) touches the same header and page.
