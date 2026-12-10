## Why

Sales and finance staff need to open frequently used customer records without typing a search. The customer list also needs to surface overdue receivables before a user opens the record, as requested in the December 5 manual test (S3-14).

## What Changes

- Show up to five server-ordered customers under `Recentes` when the trimmed search field is empty.
- Show `Títulos vencidos` beside the status in recent and search cards when the list response reports overdue receivables.
- Preserve text matching, debounce, the short-search hint and same-user search history. Keep record details, refresh, ordering eligibility and the orders UI outside this change.
- Keep portfolio selection and overdue determination on the server. Prevent recent reads by ADMIN and keep customer data isolated across sessions.
- **BREAKING** for the portal's API dependency: search list items must carry a boolean `hasOverdue`, and the API must serve `GET /api/v1/customers/recent`. Validate the provisional contract with the backend before integration and merge the backend first.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `customer-lookup`: Add recent results, consume the overdue flag in both lists, and specify the interaction with search history and sample mode.

## Impact

- Affects `/clientes`, the customer lookup source, query and list response schemas, and customer list cards. The order editor consumes the same search response and must receive the stricter shape.
- The API supplies the seller's current portfolio for recent reads and the full eligible list for MANAGER and FINANCE. The existing session supplies authorization. The record response remains independent of the list flag.
- Development and tests use the S3-14 proposed response shapes until the backend publishes its OpenAPI contract. No new dependencies.
