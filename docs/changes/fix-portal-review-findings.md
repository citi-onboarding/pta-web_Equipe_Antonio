---
change_id: fix-portal-review-findings
date: 2026-12-06
status: in-progress
owners: [Antonio]
tags: [customers, auth, privacy, orders, accessibility]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-06-fix-portal-review-findings/
---

# Fixes from the independent review of PR #36

## Objective

Close four findings of the independent check of PR #36, authorized by the project manager before the merge: a customer search that could reach the next user in the same tab, privacy wording that promised more than browsers do, a repeated add that was not announced, and add and remove buttons that flashed as unavailable during each save.

## Change made

- `src/app/customer-search-memory.ts` writes the signed-in user's id (never the token) in every customer search history state and ignores an entry without it or with another user's id. The id reaches `CustomersPage` and `CustomerDetailPage` through `PortalUser.id` from the confirmed session.
- The proposals and designs of `adjust-portal-after-manual-test` and `restore-customer-list-position`, and their change docs, now say that the search stays in the tab's history, can come back when the browser restores the tab, and never applies to another user.
- `order-detail-page.tsx` counts confirmed adds and appends a no-break space on even counts, so the status region changes even when the message repeats.
- `Button` gains `busy`: it ignores activation, sets `aria-busy="true"`, keeps the variant colors without the hover change and shows a progress cursor. The order editor passes `busy={saving}` and `disabled={locked}` to the add and remove buttons.

## Resulting behavior

- User A searches `pitanga`, opens a record and signs out; user B signs in in the same tab and goes back to the customer list: the field is empty, nothing of A is shown and no request carries `pitanga`.
- Adding the same product twice in a row announces `<descrição> adicionado ao pedido.` both times.
- During a quantity save, `Adicionado ✓` stays green and `Remover item` keeps its secondary look; clicks are ignored and nothing is sent until the save ends. While the draft is being checked or is no longer a draft, both look unavailable as before.

## Impact

- Privacy: closes the path from A's history entry to B's screen. The opaque user id is kept in history state; the token never is.
- API contract: none.

## Validations executed

| Gate                                                                             | Actual result                                                                                   |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `pnpm format:check`, `pnpm lint`, `pnpm typecheck`                               | exit 0                                                                                          |
| `pnpm spec:validate`                                                             | 9 items passed before the archive, 8 after                                                      |
| `pnpm test:coverage --maxWorkers=2` (empty env directory)                        | 91 files, 1233 tests passed; statements 97.23%, branches 94.47%, functions 97.99%, lines 98.11% |
| `pnpm exec playwright test e2e/customer-lookup.spec.ts e2e/order-editor.spec.ts` | 13 passed in Chromium, including the user change with the back button                           |
| `pnpm build`                                                                     | exit 0 (the existing chunk-size warning remains)                                                |

## Related artifacts

- Proposal, design, tasks and spec deltas: `openspec/changes/archive/2026-12-06-fix-portal-review-findings/`
- Updated specs: `openspec/specs/customer-lookup`, `openspec/specs/auth`, `openspec/specs/orders`
- Previous changes: [adjust-portal-after-manual-test](adjust-portal-after-manual-test.md), [restore-customer-list-position](restore-customer-list-position.md)
- ADRs: Not applicable

## Usage

Not applicable: the behavior is in `/clientes`, the customer record and the order editor.

## Implementation notes

- Sign-out already replaces the current history entry with `/entrar`, so that entry keeps no search; earlier entries cannot be cleared by the page, which is why the user id check is the protection.
- A click on add or remove during a save is ignored, not queued.
- `openspec archive` failed with `EPERM` while the dev server watched the worktree and rolled back; the deltas were applied to the main specs by hand and the folder copied to the archive, as in `restore-customer-list-position`.
