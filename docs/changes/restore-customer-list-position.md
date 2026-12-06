---
change_id: restore-customer-list-position
date: 2026-12-05
status: in-progress
owners: [Antonio]
tags: [customers, orders, accessibility]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-05-restore-customer-list-position/
---

# Return to the customer list position and name the remove button

## Objective

Fix two frictions the project manager found in the second manual test of PR #36: returning from a customer record opened the list at the top, far from the opened customer, and the order line's remove button showed the product code.

## Change made

- A plain click on a customer result first replaces the list's history entry with the search term, `window.scrollY` and the customer code, then opens the record with the same state. `← Clientes` passes that state back. Modified clicks (new tab or window) keep the link's default behavior.
- `CustomerSearch` restores the position in a layout effect once the current results are in the page: it focuses the opened customer's link without scrolling, scrolls the window to the saved position, and scrolls the link into view when no position is known or the link is outside the viewport. The position is restored once and dropped when the person types.
- `src/app/customer-search-memory.ts` validates the position (finite, zero or more) and the code (1 to 100 characters).
- The order line's remove button reads `Remover item` with `aria-label` `Remover item: <descrição>`.
- `src/shared/testing/setup.ts` replaces jsdom's unimplemented `window.scrollTo` and the missing `scrollIntoView` with no-ops that tests spy on.

## Resulting behavior

- Searching `quila`, scrolling to `Ateliê Quila 15 Ltda`, opening it and returning by `← Clientes` or the browser back button shows the list at the same position, with that customer focused and visible, and the address stays `/clientes`.
- Without a known position, the page scrolls to the opened customer.
- The remove button shows `Remover item`; screen readers hear `Remover item: <descrição>`.

## Impact

- Privacy: the position and the opened customer's code stay in the tab's history state with the search term; nothing enters the address, copied links or local or session storage. The browser can bring them back when it restores the tab; they never apply to another user ([fix-portal-review-findings](fix-portal-review-findings.md)).
- API contract: none.

## Validations executed

| Gate                                                                             | Actual result                                                                                     |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `pnpm format:check`, `pnpm lint`, `pnpm typecheck`                               | exit 0                                                                                            |
| `pnpm spec:validate`                                                             | all items passed, including `restore-customer-list-position` before the archive                   |
| `pnpm test:coverage --maxWorkers=2` (empty env directory)                        | 91 files, 1224 tests passed; statements 97.22%, branches 94.38%, functions 97.99%, lines 98.11%   |
| `pnpm exec playwright test e2e/customer-lookup.spec.ts e2e/order-editor.spec.ts` | 12 passed in Chromium, including the scroll return by `← Clientes` and by the browser back button |
| `pnpm build`                                                                     | exit 0 (the existing chunk-size warning remains)                                                  |

## Related artifacts

- Proposal, design, tasks and spec deltas: `openspec/changes/archive/2026-12-05-restore-customer-list-position/`
- Updated specs: `openspec/specs/customer-lookup`, `openspec/specs/orders`
- Previous change: [adjust-portal-after-manual-test](adjust-portal-after-manual-test.md)
- ADRs: Not applicable

## Usage

Not applicable: the behavior is in `/clientes`, the customer record and the order editor.

## Implementation notes

- React Router's `<ScrollRestoration>` was not used because it keeps positions in session storage.
- `openspec archive` applied the deltas but could not move the change folder (`EPERM` on Windows while the dev server watched the worktree), so it rolled back. The same deltas were applied to the main specs by hand and the folder was copied to the archive; `pnpm spec:validate` passes.
