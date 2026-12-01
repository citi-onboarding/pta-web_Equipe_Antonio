## Why

Sellers currently call finance to learn whether a customer can order and how much credit remains. S1-19 delivers US-004 customer search and records, showing server-provided credit and every order restriction while preparing the entry point for Sprint 2 order assembly.

## What Changes

- Add `/clientes` search by company name, code or CNPJ, with a 300 ms delay, a trimmed minimum of two characters, and up to 20 results. Keep search text only in page state.
- Add `/clientes/:code` with customer data, available credit exactly as received (including negative or arithmetically inconsistent values), overdue receivables, and an always-unavailable `+ Novo pedido` action with all reasons in text.
- Default to clearly labelled invented examples. A public build setting `VITE_CUSTOMER_LOOKUP_SOURCE=api` selects authenticated, runtime-validated API reads without falling back to examples on failure.
- Preserve SELLER, MANAGER and FINANCE access and server authority over portfolios; ADMIN and unsigned visitors cannot access customer data.
- End the browser session on any protected request's 401: token removal, whole-cache removal, then replacement navigation to `/entrar`. This is **scope moved from S1-07 D4** and includes preserving cross-tab sign-out when logout itself returns 401.
- Add contract, component, session and browser evidence, including light/dark screenshots at 390 and 1280 px, accessibility checks, and sample-data provenance checks.

Out of scope: order assembly, ERP refresh, churn, customer order history, document triage, API/mobile changes, new dependencies, pagination, a new menu entry, v2 token migration/fonts/theme switch, and switching the deployed environment to real data.

## Capabilities

### New Capabilities

- `customer-lookup`: Search, record, read-only credit display, source selection, error handling and sample-data behavior.
- `portal-navigation`: Customer-record routing and access using the existing customer permission and menu entry.
- `auth`: Session termination after any protected 401 and preservation of logout's cross-tab announcement.

### Modified Capabilities

None in `openspec/specs/`, which is empty at this base. Navigation and authentication already have in-flight specifications; this change adds requirements in those capability paths using ADDED deltas.

## Impact

- Base: `8ad4f8f` on `develop`, after web PRs #5–#8 merged; branch `feat/s1-19-busca-ficha-cliente`. The user approved adapting the original `63af808` plan to this merged base.
- API contract unchanged: `GET api/v1/customers?search=…` and `GET api/v1/customers/:code`, from the supplied S1-18 contract. Runtime validation rejects malformed or inconsistent eligibility data without recalculating credit. The API alone filters real portfolios.
- New `customer-lookup` feature and app composition; reuse the merged S1-17 currency, civil-date and Card files unchanged. Add Button, StatusChip and debounce support in shared code.
- Session changes affect every protected API request, including `/me`, logout and the merged ERP-status request. No change under `src/features/auth/`; the public login client remains independent.
- Environment schema, Docker build argument, README and architecture guards gain the source setting/targets. No dependencies or other repository changes.
- High risk due to session scope. Antonio reviews and merges, with manager approval in DocuData. Per D17, Antonio's pre-code prompt review was explicitly waived by the person running planning. Gate 1 was approved by the user after two failed rounds and their blocking findings were corrected; gate 2 remains pending for a new session after a signed commit.
- The token migration remains a separate, unassigned change. Existing semantic background/foreground/currentColor utilities apply under D9; existing merged ERP warning tokens remain untouched.
