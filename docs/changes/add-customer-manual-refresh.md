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

| Command                    | Result                                                                                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`        | `All matched files use Prettier code style!`                                                                                                                                |
| `pnpm verify`              | typecheck and lint clean; `Test Files 114 passed (114)`, `Tests 1903 passed (1903)`; `openspec validate --all --strict`: `Totals: 10 passed, 0 failed`; skills check passed |
| `pnpm test:coverage`       | `Tests 1903 passed`; statements 97.68%, branches 95.17%, functions 98.36%, lines 98.36%                                                                                     |
| `pnpm build`               | exit 0                                                                                                                                                                      |
| `pnpm test:e2e` (two runs) | `213 passed`, `1 failed` in each                                                                                                                                            |

The e2e failure is `finance-queue.spec.ts`, "a seller forwards a blocked sample order", in a different width and theme in each run: the `Bloqueado por crédito` text does not appear after `Enviar ao ERP`. It also happens without this change: with `--repeat-each=8` on the base commit `54be26a` it failed 7 times, as it did on this branch. All `customer-lookup.spec.ts` tests pass.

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
- The flaky finance e2e test deserves its own task.
