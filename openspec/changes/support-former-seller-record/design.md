## Context

See `proposal.md`. The back's S2-21 OpenAPI defines two record shapes with a required `access` discriminator and six null fields in FORMER_SELLER. The current web schema assumes the older FULL-only shape. The feature owns API validation and sample data; the app route composes the record view.

## Goals / Non-Goals

**Goals:** Reject variant mismatches before render, keep the browser's visibility consistent with the API's access mode, and display the returned title data without recalculating credit.

**Non-Goals:** Browser authorization, historical transfer calculation, backend changes, or a new title API.

## Decisions

1. Use a discriminated union at the existing Zod boundary. FULL retains its eligibility refinement; FORMER_SELLER requires literal nulls. A permissive optional-field schema was rejected because it could render sensitive data from an invalid former-seller response.
2. Keep title status presentation local to the customer lookup feature, comparing YYYY-MM-DD civil dates with server `asOf`. Parsing dates through the browser time zone was rejected because it could shift the day. The API remains the authority for title selection and credit.
3. Compose views by `access` in the detail route; narrow component props to FULL when they need credit. This follows `src/app` → `src/features` and keeps the existing query/cache and 403 behavior.
4. Derive both messages from a shared reason phrase, adding `Pedido bloqueado:` above and retaining `Novo pedido indisponível:` below. The banner uses `bad`/`bad-bg` tokens, `StatusChip`, text, and `role="status"`; title and notice surfaces reuse `Card`, `ink`, `ink-muted`, `line`, and `surface-raised`. No literal or default palette colors are introduced. Both themes and 390 px/desktop widths need review.
5. Invent one transferred customer with synthetic identities and a seller-history interval. The sample source projects FORMER_SELLER for the example seller and FULL for manager/finance. It keeps a never-served customer as 403. A generic role-only sample was rejected because it would not demonstrate the transfer.

## Risks / Trade-offs

- New portal against old back → deploy back S2-21 before web; rollback web first.
- A malformed response might leak partial values → validate whole record before rendering and test invalid variants.
- A browser cannot prove server authorization → retain API 403 tests and describe example behavior as sample only.
- Shared sample fixture changes may affect other tests → update fixtures and run all web gates.

## Migration Plan

Merge only after back #47 is in back develop (confirmed on 2026-12-08). Release back first, then web. Rollback web before back if necessary. No persisted web data is migrated.
