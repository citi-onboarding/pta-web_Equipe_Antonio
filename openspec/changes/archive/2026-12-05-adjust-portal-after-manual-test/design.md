## Context

See proposal.md (Why). All items are web-only and read contracts already published by the API (`erp-sync.openapi.ts`, `erp-sync.schemas.ts`, `erp-sync.router.ts` on the back `develop`). The portal keeps the dependency rule `app → features → shared`; features cannot import each other, so behavior reused by customer search (customer-lookup) and product search (orders) lives in `src/shared`.

## Goals / Non-Goals

**Goals:** fix the twelve items of the manual test with tests for each; keep every change reversible and local.

**Non-Goals:** API changes; listing customers before typing; overdue badge in search results; overdue per week.

## Decisions

- **Short-search hint (`useShortSearchHint`, `src/shared/lib`).** Returns true only when the trimmed text has exactly one character and the 600 ms debounced value equals it. Built on the existing `useDebouncedValue`. Both searches render the hint right under their field and point the field's `aria-describedby` at it. Rejected: a shared component; the two features already own their markup and only the timing rule is common.
- **Unavailable `Button` style.** `Button` keeps `aria-disabled` (focusable, reasons read as its description) but replaces the variant colors by `border-line bg-surface-alt text-ink-muted cursor-not-allowed` instead of `opacity-50` over the primary blue, which looked enabled. `ink-muted` on `surface-alt` is about 6.8:1 (light) and 8.5:1 (dark). Applies to every unavailable `Button`, which is the intended system-wide meaning.
- **Customer search in the tab history ("memória da aba", manager's decision on 05/12/2026).** `CustomersPage` reads the term from the router's `location.state` and writes it on each change with `navigate({ pathname }, { replace: true, state })`, so one history entry exists for the list and the address stays `/clientes`. Entries the field writes carry a marker, so a late navigation from typing never overwrites newer text; any other navigation (menu link, back link) replaces the field. The result link carries the term in navigation state, and `CustomerDetailPage` passes it back in the state of `← Clientes`, so the link points to `/clientes` and brings the search back. `src/app/customer-search-memory.ts` holds the state shape and the 100-character limit. Rejected: the URL (the term would show in the address, copied links, the tab history and the static host's log on reload); session storage (forbidden by the spec).
- **Overdue badge.** `StatusChip` tone `bad` with label `Títulos vencidos`, beside the status chip; text plus glyph, never color alone.
- **Add confirmation.** `ProductSearch` receives the codes in the confirmed draft. A product in the draft shows `Adicionado ✓` with `border-ok bg-ok-bg text-ok` and accessible name `Adicionado: <descrição>. Adicionar mais` (visible label first, WCAG 2.5.3); otherwise `Adicionar` with name `Adicionar <descrição>`. The page sets the last confirmed add, and a `role="status"` region announces `<descrição> adicionado ao pedido.`.
- **Automatic quantity save.** Each row keeps the typed text in local state, commits it 600 ms after the last change and at once on blur, and skips a commit equal to the confirmed quantity. The page validates as before; when a replacement is already pending it stores the latest quantity per product in a ref and an effect sends one more replacement, built from the confirmed draft, once the pending one succeeds. A failure drops queued edits and resets the fields (existing `failedSaves` rule). A row follows the confirmed quantity only when it has no newer local edit, so a confirmation of 5 never overwrites a typed 7. The field is read-only while the draft is being checked after an uncertain save or is no longer a draft. Managers and finance never reach the editor (they get `OrderView`), so read-only roles are unchanged.
- **Order filters on change.** `OrdersFilters` applies status in its `onChange`; the seller field keeps the existing draft-following-URL logic and applies through a 600 ms debounce effect. The `Aplicar filtros` button and the form submit are removed; Enter in the seller field applies immediately.
- **Synchronization.** New `api/run-erp-sync.ts` and `api/list-erp-sync-runs.ts` with Zod schemas matching the API; a 409/502 body is parsed with the same run schema from `ApiError.body`. The run uses a 5-minute timeout (a round answers only when it ends; the client default is 10 s). After any answer the page invalidates `["erp-sync-status"]` and the runs query. The page uses the protected client, like the header badge; the route is already ADMIN-only. Messages map in `lib/run-labels.ts`. Cooling-down time uses a new `formatRecifeTime` (`HH:MM`) in `src/shared/lib/datetime.ts`.
- **Dashboard.** The overdue card moves above the tabs, titled `Clientes em atraso hoje`, with `Posição em dd/mm/aaaa`; the week grid becomes two columns. The overdue query key does not depend on the week, so moving weeks does not re-request it.
- **DistriLux tokens.** Only existing tokens: `surface-alt`, `ink-muted`, `line`, `ok`, `ok-bg`, `bad`, `bad-bg`, `warn`, `warn-bg`, `azul`; shared components `Button`, `Card`, `StatusChip`, `PageHeading`.

## Risks / Trade-offs

- [The term survives a reload of the same tab, and can come back when the browser restores a closed tab or a previous session, because browsers keep history state] → Wanted for the same person: it is the tab's memory and never reaches the address, a link or storage. It never applies to another user: each entry carries the signed-in user's id (change `fix-portal-review-findings`).
- [Automatic save sends more replacements than the button did] → Debounce of 600 ms, skip when unchanged, one request in flight, latest value wins.
- [Status applied on each keyboard arrow press in some browsers] → Each change is a cheap list read and replaces the history entry only through the router's normal navigation; acceptable.
- [A sync round can exceed 5 minutes] → The page then shows the generic failure and re-reads status and runs, which reveal the real outcome.

## Migration Plan

Front-end only; deploy with the next web release. Rollback is reverting the PR.
