---
change_id: adjust-portal-after-manual-test
date: 2026-12-05
status: in-progress
owners: [Antonio]
tags: [auth, customers, orders, erp, dashboard, accessibility]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-05-adjust-portal-after-manual-test/
---

# Portal adjustments after the manual test of 05/12/2026

## Objective

Remove the friction the project manager found when testing the portal by hand on 05/12/2026: lost password and search, an unavailable order action that looked available, extra clicks to save quantities and apply filters, no way to start a synchronization, and an overdue count that looked like a figure of the selected week.

## Change made

- Sign-in keeps the typed password after a failed attempt and offers a `Mostrar senha`/`Ocultar senha` toggle (`aria-pressed`, `aria-controls`); the password is masked again on each attempt.
- Customer search ("memória da aba", manager's decision on 05/12/2026): the term lives only in the router state of the list's history entry. `src/app/customer-search-memory.ts` holds the state shape and the 100-character limit. `CustomersPage` writes the entry with `replace: true` on each change and marks entries written by the field, so a late navigation from typing never overwrites newer text. Result links carry the term in navigation state, and `CustomerDetailPage` passes it back in the state of `← Clientes`.
- The short-search hint (`useShortSearchHint` in `src/shared/lib`) waits 600 ms on exactly one character, in customer and product search.
- `Button` draws an unavailable action with `border-line bg-surface-alt text-ink-muted cursor-not-allowed` instead of `opacity-50` over the variant colors, and gains a `success` variant.
- The customer record shows a `Títulos vencidos` badge beside the status when the record has overdue titles.
- Order editor: the table price stands out; the add button reads `Adicionar` or `Adicionado ✓` (success tone) with the product in its accessible name, and a status region announces each add. Quantities save 600 ms after the last change, on blur or with Enter, with one request in flight and the latest value per product queued; the `Atualizar` button is gone.
- Order lists apply status on change and the seller after 600 ms or on Enter; `Aplicar filtros` is gone.
- Synchronization page (ADMIN): `Sincronizar agora` calls `POST /api/v1/erp-sync/run` (5-minute timeout), explains each outcome in Portuguese, refreshes the header badge and lists the latest 10 runs from `GET /api/v1/erp-sync/runs`.
- Dashboard: `Clientes em atraso hoje` with `Posição em dd/mm/aaaa` sits above the week tabs.

## Resulting behavior

- A wrong password keeps the field filled and masked; the toggle shows or hides it.
- Searching `pitanga`, opening a result and returning with `← Clientes` or the browser back button shows `pitanga` and its results again, while the address stays exactly `/clientes`. Opening a record directly leads back to an empty search. The menu link clears the search. A `busca` parameter in the address is ignored.
- `Digite ao menos 2 caracteres para buscar.` appears only after a 600 ms pause on one character, right under the field.
- An unavailable `+ Novo pedido` looks muted, stays focusable and keeps its reasons right below it.
- Line quantities save on their own; filters apply on their own and stay in the URL.
- The admin runs a synchronization and sees its outcome and the latest runs.

## Impact

- API contract: none; uses routes the API already publishes.
- Privacy: the password never enters the URL, storage or console. The customer search term (a name, code or CNPJ of a customer company) never enters the address, copied links or local or session storage; it stays in the tab's history state, survives a reload of the same tab and can come back when the browser restores the tab or session. It never applies to another user: each entry carries the signed-in user's id ([fix-portal-review-findings](fix-portal-review-findings.md)).
- Every unavailable `Button` in the portal now uses the muted style.
- Out of scope (need API work): customers listed before typing, the overdue badge in search results, overdue counts per week.

## Validations executed

| Gate                                                    | Actual result                                                                                                                                                                                                                         |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`                                     | `All matched files use Prettier code style!`                                                                                                                                                                                          |
| `pnpm lint`                                             | `eslint .`, exit 0                                                                                                                                                                                                                    |
| `pnpm typecheck`                                        | `tsc --noEmit`, exit 0                                                                                                                                                                                                                |
| `pnpm spec:validate`                                    | `openspec validate --all --strict`, all items passed                                                                                                                                                                                  |
| `pnpm test:coverage --maxWorkers=2`                     | 91 files, 1217 tests passed with an empty env directory; statements 97.09%, branches 94.24%, functions 97.95%, lines 98%. With an untracked local `.env.local`, four `env.test.ts` default checks fail on that machine only           |
| `pnpm build`                                            | exit 0 (the existing chunk-size warning remains)                                                                                                                                                                                      |
| `pnpm exec playwright test e2e/customer-lookup.spec.ts` | 6 passed in Chromium (clean list address, back link and browser back restore the search, axe at 390 and 1280 px in light and dark). The other updated specs were not run locally because of the machine's memory; CI does not run E2E |

## Related artifacts

- Proposal, design, tasks and spec deltas: `openspec/changes/archive/2026-12-05-adjust-portal-after-manual-test/`
- Updated specs: `openspec/specs/auth`, `customer-lookup`, `orders`, `erp-sync-status`, `sales-dashboard`
- ADRs: Not applicable

## Usage

Not applicable: the behavior is in the existing pages (`/login`, `/clientes`, `/pedidos`, `/sincronizacao`, `/`).

## Implementation notes

- Removing a line right after editing a quantity can be ignored while that save is in flight; the line buttons show as busy meanwhile.
- The search term restored from history state is cut to 100 characters, and any non-text state is ignored.
