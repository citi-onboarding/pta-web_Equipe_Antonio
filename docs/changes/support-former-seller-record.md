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
- Review fix: every FULL example builds its titles first and derives open, overdue and available cents from them, as the back end's `calculateCredit` does (unpaid titles due on or after `asOf` are open; those due before are overdue). Titles come newest first. The transfer example uses dates relative to the Recife day, and one transfer date drives both the record and the former-seller filter. `EX-C-9010` (`Redes Guapuruvu Ltda`) is the dedicated active example without titles, preserving `EX-C-9007` (`availableCents: 3_200_000`) for consistency with `example-orders.ts`, and transfer title numbers use `9900009` and `9900010` outside the real `titulos.csv` range.
- Post-PR #45 integration and review fixes: merged `develop` preserving `<Eyebrow>`, `<BackLink>`, `.credit-bar` and the two-column credit/overdue grid on FULL records; updated the OpenSpec delta to retain all post-PR #45 requirements; exported `fullRecordSchema` for `credit-limit-box.test.tsx`; replaced `<aside>` in `FormerSellerNotice` with `.notice-bar` (`<p>`) to avoid nested landmarks; moved `daysBetween` to `src/shared/lib/civil-date.ts`; and replaced the blind `queryByRole("status", { name: /Pedido bloqueado/ })` assertion in `router.test.tsx` with text-based assertions in both `FORMER_SELLER` and allowed `FULL` tests.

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

Commands ran on Windows with Node v22 and pnpm 12.5.1 on the post-`develop` merge branch (`fix/s3-16-pr49-review`).

| Command                                                                                                                                   | Observed result                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Focused Red/Green (`civil-date.test.ts`, `example-customers.test.ts`, `former-seller-notice.test.tsx`)                                    | Confirmed Red assertion failures for `daysBetween`, `EX-C-9007`/`EX-C-9010`/title numbers, and `<aside>` `complementary` landmark; all passed after production updates.                         |
| `pnpm exec vitest run src/shared/lib/civil-date.test.ts src/features/customer-lookup src/app/router.test.tsx src/app/order-flow.test.tsx` | `Test Files 10 passed (10)`; `Tests 386 passed (386)`.                                                                                                                                          |
| `pnpm format:check`                                                                                                                       | `All matched files use Prettier code style!`.                                                                                                                                                   |
| `pnpm verify` (`typecheck`, `lint`, `test`, `spec:validate`, `skills:check`)                                                              | `tsc --noEmit` passed; `eslint .` passed; all 133 test files / 2062 tests passed; OpenSpec `Totals: 11 passed, 0 failed`; skills check passed (17 mirrored, 6 openspec).                        |
| `pnpm test:coverage`                                                                                                                      | `Test Files 133 passed (133)`; `Tests 2062 passed (2062)`; statements 97.98%, branches 95.27%, functions 98.66%, lines 98.64%.                                                                  |
| `pnpm build`                                                                                                                              | `tsc --noEmit` passed; `436 modules transformed`; `built in 947ms`. Vite reported its existing large-chunk warning.                                                                             |
| `pnpm exec playwright test e2e/customer-lookup.spec.ts e2e/distrilux-identity.spec.ts`                                                    | `131 passed (3.6m)` covering former-seller, blocked FULL banner, allowed empty-title FULL (`EX-C-9010`), keyboard navigation, Axe WCAG 2 A/AA and 2.1 A/AA, 390 px/1280 px, light/dark.         |
| Synthetic identity provenance                                                                                                             | 26 files in `PTA-2026.2` checked for `guapuruvu`, `ex-c-9010`, `99000000000032`, `9900009`, `9900010`, `vagalume`, `nilo serafim`, `marina teixeira`, `ex-c-9009`, `99000000000009`; 0 matches. |

## Related artifacts

- [Proposal](../../openspec/changes/support-former-seller-record/proposal.md)
- [Customer lookup delta](../../openspec/changes/support-former-seller-record/specs/customer-lookup/spec.md)
- [Design](../../openspec/changes/support-former-seller-record/design.md)
- [Tasks](../../openspec/changes/support-former-seller-record/tasks.md)
- Related web ADR: Not applicable; the change introduces no new architectural decision.

## Usage

In example mode, sign in as the example seller and search `vagalume`; open the result to see FORMER_SELLER. Open `pitanga` to see the blocked banner on a FULL record, and `guapuruvu` (`EX-C-9010`) for a record without titles. In API mode, the backend determines access and title membership.

## Implementation notes

The sample transfer happens 18 days before the Recife day. Title 9900009 is issued 3 days before the transfer and paid 7 days after it; title 9900010 is issued the day after the transfer and stays open. The sample source uses the issue date for visibility, not the payment date. The page does not know the real transfer date and does not display one.
