---
change_id: add-order-editor
date: 2026-12-03
status: in-progress
owners: [Kaio Ruan da Silva Barros]
tags: [orders, customers, credit, accessibility]
related_adrs: []
openspec_change: openspec/changes/add-order-editor/
---

# S2-03 Assemble an order in the portal

## Objective

Let a seller start a draft from an eligible customer record, assemble its product lines without entering prices, and return to a server-saved API draft by its address.

## Change made

Added an API-backed order source and a labelled, tab-lifetime example source; runtime response schemas; seller-only order route; product search and line editor; and coordinated customer source selection. The order source defaults to API. In the seller flow, customer reads also use API whenever orders use API. The Docker builder passes the order source build argument into Vite. Existing sample customer codes now use an `EX-C-` prefix because the previous codes occurred in a client order spreadsheet.

## Resulting behavior

- An eligible seller creates one draft from a customer record and opens `/pedidos/:id`; restriction reasons still keep ineligible actions unavailable.
- Search returns active products from the selected source. The seller adds, edits, combines, or removes lines with integer quantities of 1–9,999 and at most 50 distinct products. Requests send product codes and quantities, never prices.
- Confirmed line subtotals, order total, available credit, and any over-limit amount are displayed in reais. Metre lines are marked for review without conversion.
- A direct API draft visit reads the saved order again. Failed writes keep the last confirmed draft; failed or forbidden reads reveal no order details. Other roles and visitors cannot read the order through this route.
- When both settings select examples, the demonstration uses invented identifiers, labels the data and does not make order HTTP requests. Any other combination uses API orders, so a real customer never gets a sample draft. A sample draft disappears when its tab cache ends.
- Repeated activation of New order or Add while a request is pending sends one request. A draft read that answers after a confirmed replacement is discarded, so the next replacement keeps the confirmed lines.
- A revisit shows a draft only after a new read answers. Refused creation or changes name the server's cause and products; after 403, 404 or 409 the order, or the customer record for an ineligible customer, is read again.
- The over-limit warning follows `credit.exceedsCents`. Sample drafts stay for the whole tab. Keyboard focus stays on a line's update control and moves to the item list after a removal.

## Impact

The new seller route and customer-record action are user-visible. The protected order API contract from S2-02 is consumed without backend changes. `VITE_ORDERS_SOURCE=api|example` is a public build setting with `api` as default; production builds must provide the intended value before deployment. Existing customer samples have new URL codes, affecting only example-mode links. No migration, secret, new dependency, or native runtime change. The code follows the app → features → shared boundary. Review risk is medium as specified in S2-03: the screen displays commercial data, while server authorization and credit decisions remain authoritative.

## Validations executed

Commands used Node 22.23.5 and pnpm 12.5.1. The local Windows pnpm launcher was broken, so commands invoked the pinned pnpm script through Node 22. The E2E runs used a prebuilt example bundle and a direct Vite preview command in a temporary local Playwright configuration; the tracked command was restored afterward.

| Gate                                                     | Actual result                                                                                                                                          |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm format:check`                                      | `All matched files use Prettier code style!`                                                                                                           |
| `pnpm typecheck`                                         | `tsc --noEmit`, exit 0                                                                                                                                 |
| `pnpm lint`                                              | `eslint .`, exit 0                                                                                                                                     |
| `pnpm verify`                                            | `tsc`, `eslint`, 65 files/777 tests, OpenSpec 11 passed/0 failed, skills check; exit 0                                                                 |
| `pnpm exec vitest run --maxWorkers=2 --reporter=verbose` | 65 files, 773 tests passed before four additional edge cases                                                                                           |
| `pnpm test:coverage --maxWorkers=2`                      | 65 files, 777 tests passed; statements 97.44%, branches 93.93%, functions 97.82%, lines 98.07%                                                         |
| `pnpm spec:validate`                                     | 11 items passed, 0 failed, including `add-order-editor`                                                                                                |
| `pnpm skills:check`                                      | 17 mirrored skills and 6 OpenSpec skills checked                                                                                                       |
| `pnpm build`                                             | 286 modules transformed; built in 1.79 s, exit 0; Vite noted a chunk above 500 kB                                                                      |
| Example build and `pnpm exec playwright test`            | 149 Chromium tests passed in 3.7 min, including the five new editor scenarios and four axe/layout combinations; exit 0 after ending the preview server |
| `docker build -t distrilux-web:s2-03-check .`            | Built successfully, exit 0                                                                                                                             |
| Temporary image HTTP check                               | `/health.json` returned 200 with `Cache-Control: no-store`; `/pedidos/qualquer-id` returned 200 HTML through SPA fallback; container stopped           |
| `pnpm exec playwright test e2e/order-editor.spec.ts`     | After Gate 2's keyboard-test correction, all 5 editor tests passed in 34.1 s at 390/1280 px in light/dark                                              |
| `tasks/S2-03/check-example-provenance.ps1`               | 77 names/codes/words and 30 CNPJs derived from examples, compared with 24 text files and 2 spreadsheets; 0 matches                                     |
| `git diff --check`                                       | Exit 0, no whitespace errors                                                                                                                           |
| Review corrections (2026-12-03)                          | Red: older read and source-combination tests failed on their assertions; Green: 781 tests passed; each new test fails when its guard is removed        |

The new editor screenshots were inspected at [390 light](screenshots/add-order-editor/order-editor-390-light.png), [390 dark](screenshots/add-order-editor/order-editor-390-dark.png), [1280 light](screenshots/add-order-editor/order-editor-1280-light.png), and [1280 dark](screenshots/add-order-editor/order-editor-1280-dark.png). The API contract and UI states also have MSW route tests. The Playwright test was added after the initial Green; its first run exposed an ambiguous locator and an invalid ARIA attribute. Gate 2 initially returned NÃO PASSA because provenance omitted CNPJs/distinctive words and keyboard coverage omitted update/remove. Both were corrected, affected checks reran, and the same independent reviewer returned PASSA in a limited recheck. The reviewer did not rerun the E2E tests or give human approval.

## Related artifacts

- [Proposal](../../openspec/changes/add-order-editor/proposal.md), [order spec](../../openspec/changes/add-order-editor/specs/orders/spec.md), [customer delta](../../openspec/changes/add-order-editor/specs/customer-lookup/spec.md), [design](../../openspec/changes/add-order-editor/design.md), and [tasks](../../openspec/changes/add-order-editor/tasks.md).
- Task, prompt, gate records, and provenance script remain in the workspace `tasks/S2-03/` outside this repository.
- ADR: Not applicable. The source coordination is a local, reversible build selection using the existing source pattern; it does not establish a new durable boundary, data contract, provider, or security invariant.
- OpenSpec archive: pending separate authorization. PR [#26](https://github.com/citi-onboarding/pta-web_Equipe_Antonio/pull/26) has green CI; human review, merge, and release remain pending.

## Usage

With `VITE_ORDERS_SOURCE=api` (default), sign in as a seller, open an eligible customer, select `+ Novo pedido`, and use the resulting `/pedidos/:id` address to resume the server draft. Set both `VITE_ORDERS_SOURCE=example` and `VITE_CUSTOMER_LOOKUP_SOURCE=example` before building to demonstrate with sample data.

## Implementation notes

API persistence depends on the S2-02 backend and a valid seller session; browser storage is not used for draft data. The sample source keeps drafts only in TanStack Query memory. The build emits a non-blocking chunk-size warning. CI ran on the published PR; no live backend verification, human approval, or deployment was performed in this session.
