## Why

The review of PR #36 after its merge (06/12/2026) found two medium and several low problems, and the manager decided to fix them in a follow-up pull request before the portal goes from `develop` to `main`. The worst one shows a seller a line quantity different from the saved draft; another lets the browser's spelling service or the phone keyboard receive a password shown with `Mostrar senha`.

## What Changes

- Order editor (36.1, medium): a line's quantity field follows the confirmed quantity whenever the seller is not typing in it and nothing different typed in it waits to be saved. Pressing Enter in an unchanged field, or typing a quantity back to the saved one during another save, no longer freezes the field at an old value when the line changes by an add.
- Order editor (36.4, low): an invalid line quantity keeps its message under that line, tied to the field with `aria-invalid` and `aria-describedby`, while other lines or adds are saved.
- Sign-in (36.2, medium): the `E-mail` and `Senha` fields turn off spell checking, automatic correction and automatic capitalization, also with the password shown.
- Synchronization (36.5, low): a pause that ends on a later day shows its date (`dd/mm às HHhMM`), not only the time.
- Synchronization (36.6, low): the failure kinds `unexpected`, `not_found` and `invalid_request` sent by the back end get Portuguese reasons.
- Orders spec (36.9, low): scenario T13 describes the filters as they are since PR #36 (status applies at once; only a typed seller can be unapplied).

Out of scope, kept for later by the manager: a fixed name for the password toggle (36.3), showing a known ERP pause before the click (36.7), seller filter history entries (36.8) and a queued quantity lost when leaving the page (36.10, with the order submission of PR #34).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orders`: line quantity follows the confirmed draft; invalid line message tied to its field; T13 filter wording.
- `auth`: no spelling, correction or capitalization in the credential fields.
- `erp-sync-status`: pause end with date on a later day; three more failure reasons.

## Impact

- Business: the seller always reads the saved quantity before sending the order through the usual channel (and, after the order submission of PR #34, to the ERP).
- Security: the password is no longer exposed to a browser spelling service or a keyboard dictionary when shown.
- API contract: none; the same endpoints and bodies.
- Code: `src/app/routes/order-detail-page.tsx`, `src/features/orders/components/order-editor.tsx`, `order-items-table.tsx`, `src/features/auth/components/sign-in-form.tsx`, `src/features/erp-sync-status/lib/run-labels.ts`, `src/shared/lib/datetime.ts`.
