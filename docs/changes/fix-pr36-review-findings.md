---
change_id: fix-pr36-review-findings
date: 2026-12-06
status: in-progress
owners: [Antonio]
tags: [orders, auth, security, erp-sync-status, accessibility]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-06-fix-pr36-review-findings/
---

# Fixes from the review of PR #36

## Objective

Close the findings of the review of PR #36 that the project manager chose to fix before the portal release: a line quantity field frozen at an old value (36.1), a shown password exposed to spelling services and keyboards (36.2), an invalid line message lost on the next save (36.4), a pause end without its date (36.5), three unnamed failure kinds (36.6) and the outdated T13 scenario (36.9).

## Change made

- `order-detail-page.tsx` keeps the wanted quantities: per product code, the latest typed quantity that is queued or being saved and still differs from the draft. A code leaves the map when its save is confirmed with that quantity, when it equals the draft (directly or when the queue is flushed without changes), when its line is gone, or after a failed save. `OrderEditor` and `OrderItemsTable` pass each line its wanted quantity.
- `order-items-table.tsx` drops the handed-over text. The field keeps its value only while its save timer is pending or while a different quantity is wanted for it; otherwise it shows the confirmed quantity. The line parses its own text: an invalid value stays with `Informe uma quantidade inteira de 1 a 9.999.` under the field (`role="alert"`, `text-bad`, `aria-invalid`, `aria-describedby`) and nothing reaches the page; a valid value hands the number to the page.
- `sign-in-form.tsx` always sets `spellCheck={false}`, `autoCapitalize="none"` and `autoCorrect="off"` on its fields.
- `datetime.ts` gains `isSameRecifeDay`; `run-labels.ts` shows the pause end as `HH:MM` on the same Recife day and `dd/mm às HHhMM` otherwise, with the current time as a parameter, and names `unexpected`, `not_found` and `invalid_request`.
- The `orders` T13 scenario now says only a typed seller can be left unapplied.

## Resulting behavior

- Enter in an unchanged quantity field of 3, then adding 5 of the same product from the search: one replacement with 8 and the field shows 8 (before: 3).
- With another line saving, typing 4 and then 3 in a line confirmed at 3: no replacement for that line, and a later add of 5 shows 8.
- Typing 3 back while the save of 5 is pending keeps 3 on screen and saves 3 next.
- `0` in line A and a save of line B: line A keeps `0`, is marked invalid and keeps its message; a valid value removes both.
- With `Mostrar senha`, the `Senha` field has spell checking, correction and capitalization off, like `E-mail`.
- A pause until the next day reads `Aguarde até 06/12 às 09h00`; one later today reads `Aguarde até 15:40`.
- A 502 with kind `unexpected` reads `A sincronização falhou: erro inesperado no servidor.`

## Impact

- Business: the seller always reads the saved quantity. The wanted map is also the "not saved yet" signal that PR #34 needs to hold the submission.
- Security: the password is never sent to a browser spelling service nor learned by a keyboard dictionary.
- API contract: none.

## Validations executed

| Gate                                               | Actual result                                                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`, `pnpm lint`, `pnpm typecheck` | exit 0                                                                                                                                                  |
| `pnpm spec:validate`, `pnpm skills:check`          | 9 items passed before the archive; skills check ok                                                                                                      |
| `pnpm test:coverage --maxWorkers=2`                | 91 files, 1249 tests passed; statements 97.32%, branches 94.75%, functions 97.87%, lines 98.19%                                                         |
| `pnpm test:datetime-timezones`                     | passed in UTC and Asia/Tokyo                                                                                                                            |
| Browser tests, one at a time                       | `sign-in` 21, `order-list` 8 (after the fix below), `sales-dashboard` 11, `erp-sync-status` 6, `order-editor` 5, `customer-lookup` 8 passed in Chromium |
| `pnpm build`                                       | exit 0 (the existing chunk-size warning remains)                                                                                                        |

## Related artifacts

- Proposal, design, tasks and spec deltas: `openspec/changes/archive/2026-12-06-fix-pr36-review-findings/`
- Updated specs: `openspec/specs/orders`, `openspec/specs/auth`, `openspec/specs/erp-sync-status`
- Previous change: [fix-portal-review-findings](fix-portal-review-findings.md)
- ADRs: Not applicable

## Usage

Not applicable: the behavior is in the order editor, the sign-in page and the `Sincronização` page.

## Implementation notes

- Kept for later by the manager: 36.3 (fixed toggle name), 36.7 (known pause before the click), 36.8 (seller filter history entries) and 36.10 (queued quantity lost when leaving the page, with PR #34).
- `e2e/order-list.spec.ts`, edited by PR #36 but not run there, failed in all 8 cases: it pressed ArrowDown three times in a row on `Status`, and since each step now applies and the field follows the URL, a key pressed before the URL changed started again from the previous status. The test now waits for each status to apply before the next key. A person pressing the keys faster than a navigation could see the same skip; it is left as an observation.
- After a refused save, the refused message and an invalid line message can show together; both are true.
