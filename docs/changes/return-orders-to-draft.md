---
change_id: return-orders-to-draft
date: 2026-12-09
status: in-progress
owners: [Alam Menezes]
tags: [orders, finance, credit, accessibility]
related_adrs: []
openspec_change: openspec/changes/return-orders-to-draft/
---

# S3-12 Return blocked orders to draft and show the 20% approval ceiling

## Objective

Let the seller take a credit-blocked, rejected or failed order back to draft, explain which credit figure governs a submission, and show finance the customer limit and excess share so approvals above the 20% ceiling go to the board.

## Change made

- The order detail shows `Voltar ao rascunho` only when the API sends `canReturnToDraft: true`. One activation sends one `POST api/v1/orders/{id}/back-to-draft`, clears the blocked-send outcome of the page, sets the cached status to `DRAFT` and re-reads the order and the list.
- `returnToDraftMessage` maps every documented answer (400, 403, 404, each 409 type, 415, 429, 503 with and without a type, network errors and invalid bodies) to fixed Portuguese copy and never shows the server `detail`.
- The detail schema accepts `canReturnToDraft` (default `false`) and `credit.source` (`erp` or `synced`, optional). `CreditSummary` and the blocked-send notice say whether the figure includes orders in transit or comes from the last ERP synchronization, and always state that the submission figure is the one that counts.
- The finance queue schema requires `creditLimitCents`, `exceedsBasisPoints` and `withinApprovalCeiling`. Each card shows the limit and the excess share; the decision panel shows `Limite · Pedido · Passa X% do limite`, removes `Aprovar` outside the ceiling with the board notice, and keeps `Recusar`. An approval answered with `order-over-approval-ceiling` shows the board notice and refreshes the queue.
- Example mode mirrors the server: sample credit limits, an over-ceiling sample order, the integer basis-point rule, the 409 ceiling body, and the return with its history entry.

## Resulting behavior

- A seller on a returnable order sees the button with the explanation `O pedido volta para você ajustar e enviar de novo.`; after a successful return the owner gets the editor and a transferred seller gets the read-only `Rascunho` view, with `→ Rascunho` in the history.
- A double activation sends a single request; while it runs the button reads `Voltando ao rascunho…`.
- A failed return shows its message in an alert and the order keeps its status.
- Managers, finance users, other sellers and orders without the flag see no button.
- The draft editor states `O número que vale é o do envio.`, plus the transit and synchronization lines when the API reports the source.
- Finance sees `R$ 15.000,00 · 15% do limite` style excess figures; an order above 20% or with no limit shows `Precisa da diretoria: …` and only `Recusar`.

## Impact

- Depends on backend [PR #59](https://github.com/citi-onboarding/pta-back_Equipe-Antonio/pull/59) at `a5814b03f05e8624ac21e3584378d96253ba7481`. The queue now requires three fields, so the backend must be deployed first; an older backend makes the queue show its error state. The detail flags stay optional and keep the order screen working during rollout.
- The dashboard agenda and menu counts read the same queue schema; their test fixtures gained the three fields. In example mode the queue has one more sample order, so the sample counts grow by one.
- No route, environment variable, dependency or stored state changes. No customer data or credentials are added.

## Validations executed

All on Node 22.23.5 after merging `develop` at `417ec58` and the refactor commit:

- `pnpm format:check`: `All matched files use Prettier code style!`
- `pnpm verify` (exit 0): `tsc --noEmit` and `eslint .` clean; `Test Files  144 passed (144)`, `Tests  2305 passed (2305)`; `openspec validate` `Totals: 14 passed, 0 failed (14 items)`, including `change/return-orders-to-draft`; agent skills check passed.
- `pnpm test:coverage --maxWorkers 2` (exit 0): `Tests  2305 passed (2305)`; all files 97.73% statements, 95.24% branches, 98.63% functions, 98.43% lines.
- `pnpm build` (exit 0): `built in 1.49s`, with the existing chunk size warning.
- `pnpm test:e2e --reporter=line`: `320 passed (13.7m)`, including the S3-12 scenarios at 390 and 1280 px in light and dark with axe WCAG 2 A/AA and 2.1 A/AA and no horizontal overflow.
- Focused run: `pnpm exec vitest run src/features/orders src/app/finance-queue.test.tsx src/app/finance-decisions.test.tsx src/app/order-return-to-draft.test.tsx src/app/order-forwarding.test.tsx --maxWorkers 2` reported `Tests  465 passed (465)`.

## Related artifacts

- [Proposal](../../openspec/changes/return-orders-to-draft/proposal.md)
- [Design](../../openspec/changes/return-orders-to-draft/design.md)
- [Orders spec delta](../../openspec/changes/return-orders-to-draft/specs/orders/spec.md)
- [Tasks](../../openspec/changes/return-orders-to-draft/tasks.md)
- Screenshots in [screenshots/return-orders-to-draft](screenshots/return-orders-to-draft/)
- ADR: Not applicable. The web change only displays server decisions inside the orders feature and is reversible. The ceiling rule itself is recorded by the backend ADR in PR #59.

## Usage

Sign in as a seller and open a credit-blocked, rejected or failed order to use `Voltar ao rascunho`. Sign in as finance or manager and open `Fila do financeiro` to see the limits and the ceiling.

## Implementation notes

- After an item change the editor shows the replacement response credit, which carries no source, so the transit and synchronization lines hide until the next read (W-F).
- `use-send-watch.ts` may still remember a send after a reload; this change leaves it as it was.
- An editor kept open while the order became blocked elsewhere shows no return button until the page is read again.
