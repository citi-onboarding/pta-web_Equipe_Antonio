---
change_id: add-order-list
date: 2026-12-04
status: in-progress
owners: []
tags: [orders, web, S2-09]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-05-add-order-list/
---

# Order list and detail in the web portal

## Objective

Give sellers a quick way to answer customer questions about orders and give managers and finance visibility across the team.

## Change made

The portal validates list and detail responses against the S2-08 contract at Back commit `7e14015`. The URL holds applied filters and the list page. The API keeps responsibility for order visibility, filtering, and pagination. The local example source uses the tab query cache for drafts and derives their list rows from the stored details.

## Resulting behavior

- The list shows customer, date, total, localized status, and ERP number in server order. Pagination and filters are reflected in the URL.
- Customer selection applies immediately. Managers and finance can also apply an exact seller code. Sellers cannot submit a seller filter.
- Details show line items, chronological status history with notes, and current credit when provided. The back link restores the previous list URL.
- Sellers can still edit drafts when the detail includes credit. The editor shows the draft's status history below it, so the seller also sees who created the draft and when. The editor preserves history after a successful replacement and stays available to show its conflict message when an open draft leaves assembly.
- Empty, forbidden, and failed reads show their corresponding feedback; an empty list with active filters reads `Nenhum pedido com esses filtros.` instead of `Nenhum pedido ainda`. The example source sends no order or customer HTTP requests.

## Impact

The existing `/pedidos` and `/pedidos/:id` addresses use the S2-08 endpoints. The change uses existing frontend configuration, dependencies, session boundaries, and design tokens. No Back, Mobile, infrastructure, or data migration changes are required. Rollback is a Web deployment rollback.

## Validations executed

Executed with Node `v22.23.5` against Web base `7f69e6f`.

| Command                                                                                                                                                                                                                         | Observed result                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vitest run src/features/orders src/app/order-list.test.tsx src/app/order-flow.test.tsx src/app/order-sources.test.tsx src/app/router.test.tsx src/shared/ui/status-chip.test.tsx --reporter=dot --pool=threads --maxWorkers=1` | `Test Files 10 passed (10)`, `Tests 209 passed (209)`                                                                                                                 |
| `pnpm format:check`                                                                                                                                                                                                             | `All matched files use Prettier code style!`                                                                                                                          |
| `pnpm verify`                                                                                                                                                                                                                   | Typecheck and ESLint exited zero. `Test Files 68 passed (68)`, `Tests 856 passed (856)`, OpenSpec `Totals: 12 passed, 0 failed (12 items)`, agent skill checks passed |
| `pnpm test:coverage`                                                                                                                                                                                                            | `Tests 856 passed (856)`, 97.35% statements, 94.19% branches, 97.45% functions, 97.98% lines                                                                          |
| `pnpm build`                                                                                                                                                                                                                    | `296 modules transformed`, `built in 568ms`. Vite reported the application chunk above 500 kB                                                                         |
| `pnpm test:e2e e2e/order-list.spec.ts --repeat-each=2`                                                                                                                                                                          | `16 passed (39.2s)`. The eight keyboard, axe, and overflow scenarios passed twice                                                                                     |
| `pnpm test:e2e` with `CI=true`                                                                                                                                                                                                  | `157 passed (2.2m)`. A previous run without CI settings showed one intermittent failure in the existing editor test at 390 px in dark mode                            |
| `vitest run src/app/order-list.test.tsx src/shared/ui/status-chip.test.tsx --reporter=dot --pool=threads --maxWorkers=1`                                                                                                        | `Tests 26 passed (26)` after strengthening the line value and glyph assertions                                                                                        |

Gate 2 initially identified keyboard focus loss, a mismatch between ISO timestamp validation and rendering, and two gaps in test assertions. The filter form now stays mounted through URL updates. Selecting a customer focuses Status and changing pages focuses the results region. The list and history timestamps accept additional fractional precision and normalize to milliseconds before display. The tests check the 404 message and all eight rendered status chips.

The three focused regression tests failed before these fixes and passed afterward. The updated Playwright matrix passed all eight scenarios using Tab and Enter without directly focusing controls from the test.

Playwright saves separate list and detail screenshots under the scenario directories in `test-results/`. Visual inspection covered both themes and widths. Status token pairs achieved at least 5.91:1 contrast across both themes. No visual token values were rounded.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-add-order-list/proposal.md)
- [Design](../../openspec/changes/archive/2026-12-05-add-order-list/design.md)
- [Orders specification](../../openspec/changes/archive/2026-12-05-add-order-list/specs/orders/spec.md)
- [Tasks](../../openspec/changes/archive/2026-12-05-add-order-list/tasks.md)
- ADR: Not applicable. The change consumes an existing contract and follows the established preferences for route composition, server authorization, and query caching. It can be reverted within Web.

## Usage

Open `Meus pedidos` as a seller or `Pedidos` as a manager or finance user. For a local demonstration, configure both order and customer lookup sources as `example`.

## Implementation notes

- Seller filtering uses the exact seller code stored at creation. Older orders can retain a different code after a portfolio transfer. Suggestions only include sellers seen during the current list visit.
- A seller can open an order made by another seller if the server grants portfolio read access. The server can refuse a replacement in that case.
- The credit block shows the current credit position. Timestamps use the shared Recife presentation, for example `01/12 às 14h10`.
