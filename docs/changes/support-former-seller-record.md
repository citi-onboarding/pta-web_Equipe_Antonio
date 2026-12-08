---
change_id: support-former-seller-record
date: 2026-12-08
status: in-progress
owners: [Kaio Ruan da Silva Barros]
tags: [customer-lookup, former-seller, receivables, s3-16]
related_adrs: []
openspec_change: openspec/changes/support-former-seller-record/
---

# S3-16 Former seller record and customer titles

## Objective

Read S2-21's two customer record modes, show a former seller only the titles from their service period, list ERP titles for authorized viewers and make a blocked order reason prominent on FULL records.

## Change made

- The customer record boundary now validates a discriminated FULL/FORMER_SELLER union. FULL retains order eligibility consistency checks; FORMER_SELLER requires six null credit, overdue and eligibility fields.
- The detail route composes sections by access mode. A title list formats server cents and civil dates and derives paid, overdue or open presentation from `paidOn`, `dueOn` and the server's `asOf`.
- A former seller notice names the current seller. A FULL blocked record displays the existing reason phrases in a red status banner above credit and keeps the existing explanation below the order action.
- The example source includes a synthetic transfer: a title issued before transfer and paid afterwards remains with the former seller; a later title appears only in FULL. ADMIN and never-served sellers receive 403 in example mode.
- Review fix: every FULL example builds its titles first and derives open, overdue and available cents from them, as the back end's `calculateCredit` does (unpaid titles due on or after `asOf` are open; those due before are overdue). Titles come newest first. The transfer example uses dates relative to the Recife day, and one transfer date drives both the record and the former-seller filter. `EX-C-9007` is the example without titles.

## Resulting behavior

- A former seller can find and open the transferred example, read only the returned earlier title and its later payment, and sees no credit, overdue section or order action.
- Manager and finance receive FULL with both example titles. Current-portfolio FULL behavior remains available.
- Paid titles show payment date; unpaid titles due before the server's Recife `asOf` show `Vencido`; titles due today or later show `Em aberto`. An empty list has an explicit message.
- FULL blocked records show `Pedido bloqueado:` reasons below the header for seller, manager and finance; allowed and former records omit the banner.
- Invalid variants are rejected at the API boundary and show no partial customer data. Existing 403 copy remains unchanged.

## Impact

This is a web-only change to the customer lookup feature, detail route, fixtures and tests. There is no new dependency, environment variable, server authorization rule or persisted browser data. Compatibility requires the S2-21 backend record response (`access` and `titles`): release back before web and roll back web first if necessary. Example data is synthetic; it is not proof of a live ERP integration.

No new web ADR is needed: this change consumes the already accepted backend S2-21 contract and keeps the existing Zod, query and presentation boundaries. It adds no durable architectural choice beyond that contract; the backend decision is documented in `docs/adr/0023-seller-at-issue-for-erp-titles.md` of the back repository.

## Validations executed

Commands ran on Windows with Node v22.23.2 and pnpm 12.5.1. Red/Green details are in `tasks/S3-16/tdd-evidence.md` at the workspace root.

| Command                                                                                                              | Observed result                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`                                                                                                  | `All matched files use Prettier code style!` after the final test and documentation changes.                                                                                             |
| `pnpm verify`                                                                                                        | `Test Files 114 passed (114)`; `Tests 1861 passed (1861)`; OpenSpec `Totals: 10 passed, 0 failed`; skills checks passed. Two subsequent router tests were verified by their focused run. |
| `pnpm exec vitest run src/app/router.test.tsx`                                                                       | `Test Files 1 passed (1)`; `Tests 105 passed (105)` after the final router tests.                                                                                                        |
| `pnpm test:coverage`                                                                                                 | `Test Files 114 passed (114)`; `Tests 1863 passed (1863)`; statements 97.68%, branches 95.22%, functions 98.34%, lines 98.37%.                                                           |
| `pnpm build`                                                                                                         | `408 modules transformed`; `built in 1.39s`. Vite reported its existing large-chunk warning.                                                                                             |
| `pnpm test:e2e`                                                                                                      | `221 passed (4.8m)` including new former-seller, title, blocked banner, axe, theme and width scenarios.                                                                                  |
| `pnpm exec openspec validate support-former-seller-record --strict --no-interactive`                                 | `Change 'support-former-seller-record' is valid` after the FULL-only credit clarification.                                                                                               |
| Review fix, Red (`e47b7ca`): `pnpm exec vitest run src/features/customer-lookup/__tests__/example-customers.test.ts` | 6 failed on their assertions (credit derived from titles on 2026-11-29, 2026-12-08 and 2026-12-22; newest-first order; relative transfer).                                               |
| Review fix, Green (Linux, Node 22.23.5): `pnpm format:check`, `pnpm verify`                                          | Formatting passed; `Test Files 114 passed (114)`; `Tests 1866 passed (1866)`; OpenSpec 10/10.                                                                                            |
| Review fix, Green: `pnpm test:coverage`                                                                              | `Tests 1866 passed (1866)`; statements 97.67%, branches 95.17%, functions 98.36%, lines 98.35%.                                                                                          |
| Review fix, Green: `pnpm test:e2e` (runs `pnpm build`)                                                               | `221 passed (4.1m)`.                                                                                                                                                                     |
| Synthetic identity provenance                                                                                        | 24 text, CSV and XLSX files checked for `Vagalume`, `Nilo Serafim`, `Marina Teixeira`, `EX-C-9009` and `99000000000009`; 0 matches.                                                      |

## Related artifacts

- [Proposal](../../openspec/changes/support-former-seller-record/proposal.md)
- [Customer lookup delta](../../openspec/changes/support-former-seller-record/specs/customer-lookup/spec.md)
- [Design](../../openspec/changes/support-former-seller-record/design.md)
- [Tasks](../../openspec/changes/support-former-seller-record/tasks.md)
- Related web ADR: Not applicable; the change introduces no new architectural decision.

## Usage

In example mode, sign in as the example seller and search `vagalume`; open the result to see FORMER_SELLER. Open `pitanga` to see the blocked banner on a FULL record, and `zimbro` for a record without titles. In API mode, the backend determines access and title membership.

## Implementation notes

The sample transfer happens 18 days before the Recife day. Title 900009 is issued 3 days before the transfer and paid 7 days after it; title 900010 is issued the day after the transfer and stays open. The sample source uses the issue date for visibility, not the payment date. The page does not know the real transfer date and does not display one.
