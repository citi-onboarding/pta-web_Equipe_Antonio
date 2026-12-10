---
change_id: add-customer-manual-refresh
date: 2026-12-08
status: in-progress
owners: [Bruno Rodrigues]
tags: [customer-lookup, credit, erp]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-08-add-customer-manual-refresh/
---

# S3-13 Refresh a customer from the record

## Objective

The ERP synchronization runs hourly. A seller closing an order needs to know how old the limit on screen is and to renew it for that one customer (US-003).

## Change made

- The record contract gained the required `dataAsOf`; the record shows it and offers `Atualizar`, which calls `POST /api/v1/customers/{code}/refresh` with a 45 s timeout.
- The refresh writes its answer into the record's cache entry after cancelling any older read. The double-click guard and the outcome are kept per customer code.
- Sample mode can refresh a sample without any request.

## Resulting behavior

- `Dados de DD/MM às HHhMM` appears when the record has a data time.
- Success shows the new figures and `Atualizado às HHhMM`.
- A failure keeps the figures and shows `Não foi possível atualizar agora. Mostrando dados de …`, also at once when the browser is offline.
- A refresh asked too soon shows `Aguarde 1 minuto…` or `Aguarde 2 minutos…`.
- After a `404`, a `403`, an answer outside the contract or an unavailable answer with an invalid record, the record is read again and that read decides the screen.

## Impact

- **API:** requires the S3-13 back-end change. Against an older API every record read fails the contract, so the back end must be deployed first.
- **Security:** the browser calls only the portal API; the portfolio rule and the ERP limits stay on the server.
- **Components:** the record header gained a slot for the data age and the refresh action.
- No new dependency, route or environment variable.
- **Conflict risk:** open pull request #45 changes the same header and record page.

## Validations executed

| Command              | Result                                                                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`  | `All matched files use Prettier code style!`                                                                                                                                |
| `pnpm verify`        | typecheck and lint clean; `Test Files 114 passed (114)`, `Tests 1903 passed (1903)`; `openspec validate --all --strict`: `Totals: 10 passed, 0 failed`; skills check passed |
| `pnpm test:coverage` | `Tests 1903 passed`; statements 97.68%, branches 95.17%, functions 98.36%, lines 98.36%                                                                                     |
| `pnpm build`         | exit 0                                                                                                                                                                      |
| `pnpm test:e2e`      | `214 passed`                                                                                                                                                                |

Two older order tests were flaky and were fixed here, in the tests only: `finance-queue.spec.ts` ("a seller forwards a blocked sample order", also failing on the base commit `54be26a`) and `order-editor.spec.ts` ("order editor is accessible"). Both pressed a button while it was still busy saving items, which ignores the key on purpose; they now wait, as `order-submission.spec.ts` already did. After the fix the three order specs passed 140 of 140 with `--repeat-each=5`.

Light and dark at 390 px and 1280 px were checked from screenshots of a refreshed sample record. The failure and wait messages were not seen on screen: sample mode cannot produce them, and they use the same element and style as the success message.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-08-add-customer-manual-refresh/proposal.md)
- [Specification](../../openspec/changes/archive/2026-12-08-add-customer-manual-refresh/specs/customer-lookup/spec.md)
- [Design](../../openspec/changes/archive/2026-12-08-add-customer-manual-refresh/design.md)
- [Tasks](../../openspec/changes/archive/2026-12-08-add-customer-manual-refresh/tasks.md)
- ADR: Not applicable. The change adds one action inside one feature, with the existing client, cache and components; nothing is cross-cutting or hard to reverse.

## Usage

Open a customer record and activate `Atualizar`.

## Implementation notes

- A `503` without the `customer-refresh-unavailable` type (a gateway, for example) only shows the failure message: reading again could replace the figures with the error state.
- The pull request also carries the fix of two flaky order e2e tests; no production code of orders changed.
