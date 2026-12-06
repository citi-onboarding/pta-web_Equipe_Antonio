---
change_id: add-order-editor
date: 2026-12-03
status: in-progress
owners: [Kaio Ruan da Silva Barros]
tags: [orders, customers, credit, accessibility]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-05-add-order-editor/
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
- A direct API draft visit reads the saved order again. Failed or forbidden reads reveal no order details. The route restricts order access to sellers.
- A 403 or 404 during replacement hides order details immediately. When a write outcome is uncertain, editing pauses until a successful read confirms the current draft. The next replacement starts from those confirmed items.
- When both settings select examples, the demonstration uses invented identifiers, labels the data and does not make order HTTP requests. Any other combination uses API orders, so a real customer never gets a sample draft. A sample draft disappears when its tab cache ends.
- Repeated activation of New order or Add while a request is pending sends one request. A draft read that answers after a confirmed replacement is discarded, so the next replacement keeps the confirmed lines.
- A revisit shows a draft only after a new read answers. Refused creation or changes name the server's cause and products; after 403, 404 or 409 the order, or the customer record for an ineligible customer, is read again.
- The over-limit warning follows `credit.exceedsCents`. Sample drafts stay for the whole tab. Keyboard focus stays on a line's update control and moves to the item list after a removal.
- An address whose id is not a UUID, such as `/pedidos/abc`, shows `Pedido não encontrado.` without a retry action and sends no order request. A 400 read shows the same message without retry. A 400 replacement still keeps the confirmed draft visible.
- After any failed replacement, each quantity field returns to the confirmed quantity, so it matches the subtotal. A quantity the editor rejects before writing, such as 0, stays in the field for correction. A failure also resets unsaved entries in other lines.
- The title reads `Pedido em montagem` only for a draft; any other status shows `Pedido` with the notice that the order is no longer being assembled.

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

### Replacement recovery review

The review patch was verified with Node 22.23.5 and pnpm 12.5.1.

| Check                                                                                                                       | Result                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Red: `vitest run src/app/order-flow.test.tsx -t 'hides a draft immediately\|blocks edits after an unconfirmed replacement'` | Five expected failures. The item stayed visible after both denials and Add stayed enabled after all three unconfirmed writes.    |
| Green and Refactor: `vitest run src/app/order-flow.test.tsx src/features/orders/__tests__/order-problems.test.ts`           | 35 tests passed in each phase.                                                                                                   |
| `pnpm format:check` and `pnpm verify`                                                                                       | Formatting, typecheck, lint, 796 tests across 66 files, 11 strict OpenSpec checks, and skill checks passed.                      |
| `pnpm test:coverage --maxWorkers=4 --testTimeout=15000 --reporter=dot`                                                      | 796 tests passed. Coverage reached 97.39% statements, 94.13% branches, 97.64% functions, and 98.08% lines.                       |
| `pnpm build`                                                                                                                | Production bundle built, with Vite's chunk-size warning.                                                                         |
| `pnpm test:e2e` with a local config for an isolated build directory                                                         | 149 Chromium tests passed. Inspected the four editor captures at 390 and 1280 px in light and dark, with no horizontal overflow. |

### Manager review corrections

The manager's review of PR #26 on 2026-12-03 found three low-severity issues: an id that is not a UUID offered a retry that could never work, a refused quantity stayed in its field next to the old subtotal, and an order outside draft kept the `Pedido em montagem` title. The checks below ran with Node 22 and pnpm 12.5.1.

| Check                                                                       | Result                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red: `vitest run src/app/order-flow.test.tsx -t 'after the manager review'` | Five assertion failures: invalid ids and the 400 read showed `Não foi possível carregar o pedido.` with `Tentar novamente`, the refused field kept 60 instead of 40, and no `Pedido` heading appeared for a `SENT` order. The 400 replacement guard passed. |
| Green: `vitest run src/app/order-flow.test.tsx`                             | 38 tests passed, including the unconfirmed-replacement tests from PR #27.                                                                                                                                                                                   |
| `pnpm format:check` and `pnpm verify`                                       | Formatting, typecheck, lint, 802 tests across 66 files, 11 strict OpenSpec checks, and skill checks passed.                                                                                                                                                 |
| `pnpm test:coverage`                                                        | 802 tests passed. Coverage reached 97.41% statements, 94.2% branches, 97.65% functions, and 98.09% lines.                                                                                                                                                   |
| `pnpm build`                                                                | Production bundle built, with Vite's chunk-size warning.                                                                                                                                                                                                    |
| `pnpm test:e2e`                                                             | First run: 148 passed and the 1280 px dark editor test failed once while waiting for an empty list after removal. `e2e/order-editor.spec.ts --repeat-each 4` then passed 20 of 20, and a second full run passed all 149.                                    |
| `pnpm exec openspec validate add-order-editor --strict`                     | The change is valid.                                                                                                                                                                                                                                        |

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-add-order-editor/proposal.md), [order spec](../../openspec/changes/archive/2026-12-05-add-order-editor/specs/orders/spec.md), [customer delta](../../openspec/changes/archive/2026-12-05-add-order-editor/specs/customer-lookup/spec.md), [design](../../openspec/changes/archive/2026-12-05-add-order-editor/design.md), and [tasks](../../openspec/changes/archive/2026-12-05-add-order-editor/tasks.md).
- Task, prompt, gate records, and provenance script remain in the workspace `tasks/S2-03/` outside this repository.
- ADR: Not applicable. Source coordination uses the existing build selection pattern. Replacement recovery enforces the existing access and persistence rules inside the editor and uses the existing API contract.
- OpenSpec archive: pending separate authorization. PR [#26](https://github.com/citi-onboarding/pta-web_Equipe_Antonio/pull/26) was reviewed and corrected by the manager on 2026-12-03. Release to `main` waits for the backend release with S2-02 and its order migration.

## Usage

With `VITE_ORDERS_SOURCE=api` (default), sign in as a seller, open an eligible customer, select `+ Novo pedido`, and use the resulting `/pedidos/:id` address to resume the server draft. Set both `VITE_ORDERS_SOURCE=example` and `VITE_CUSTOMER_LOOKUP_SOURCE=example` before building to demonstrate with sample data.

## Implementation notes

API persistence depends on the S2-02 backend and a valid seller session; browser storage is not used for draft data. The sample source keeps drafts only in TanStack Query memory. The build emits a non-blocking chunk-size warning. CI ran on the published PR; no live backend verification, human approval, or deployment was performed in this session.
