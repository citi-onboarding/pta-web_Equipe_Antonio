---
change_id: customer-lookup
date: 2026-12-08
status: in-progress
owners: [Bruno Rodrigues]
tags: [customer-lookup, receivables, accessibility]
related_adrs: [ADR-0007, ADR-0009]
openspec_change: openspec/changes/archive/2026-12-08-customer-lookup/
---

# S3-14 Recent customers and overdue badges

## Objective

Let sales and finance staff open customers with recent activity immediately and identify overdue receivables from either customer list.

## Change made

- Added a protected recent-customer read to the API source. Search and recent list items share a Zod schema with a required `hasOverdue` boolean. The record keeps its separate schema.
- Reused the customer cards, status chips, and loading and retry UI. The list draws its membership, order, and overdue flags from the API response. Example mode uses fixed sample codes and derives its flags from sample receivables.

## Resulting behavior

- An empty or whitespace-only search shows **Recentes** with up to five customers in API order. Seller cards omit seller names. Manager and finance cards show them. ADMIN remains blocked at the route.
- A trimmed one-character search hides the list and shows the existing hint after a pause. Two or more characters use the existing debounced search.
- In both lists, a flagged customer shows **Títulos vencidos** beside its own status. Both chips retain their labels and glyphs.
- A recent read has its own loading, empty, failure, and retry states. Text search remains usable after a recent read fails. Invalid list payloads are rejected without showing partial cards.
- Returning from a recent card restores the empty search and recent section. Same-user text searches retain their existing history behavior. A subsequent user starts with their own recent list.

## Impact

The portal expects `GET /api/v1/customers/recent` to return `{ customers: [...] }` and both customer list endpoints to supply `hasOverdue` on every item. The orders filter also consumes the stricter search response. The backend owns portfolio selection, customer ranking and overdue evaluation. The local backend OpenAPI matches the expected endpoint and response contract. Backend PR [#56](https://github.com/citi-onboarding/pta-back_Equipe-Antonio/pull/56) is open; merge it before merging this web change. API responses that omit the flag fail validation.

## Validations executed

Run on 2026-12-08 with Node.js 22.23.5 and pnpm 12.5.1, on `feat/s3-14-recentes-e-vencidos` at `079b1b3`, based on web `develop` at `54be26a`. Vitest used `VITEST_MAX_WORKERS=2`.

| Command                                      | Observed result                                                                                                                                                            |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`             | Lockfile up to date. pnpm exited with code 0.                                                                                                                              |
| `pnpm format:check`                          | `All matched files use Prettier code style!`                                                                                                                               |
| `pnpm verify`                                | Typecheck and lint passed. Vitest reported `114 passed` files and `1873 passed` tests. Strict OpenSpec validation reported `10 passed, 0 failed`. The skills check passed. |
| `pnpm test:coverage`                         | `1873 passed`. Statements 97.65%, branches 95.15%, functions 98.35%, lines 98.34%.                                                                                         |
| `pnpm build`                                 | Vite reported `406 modules transformed` and `built in 467ms`. It warned about a chunk larger than 500 kB.                                                                  |
| `pnpm test:e2e`                              | Chromium reported `216 passed (6.0m)`.                                                                                                                                     |
| `pnpm exec openspec validate --all --strict` | After syncing the delta, 10 passed and 0 failed. After archiving, 9 specs passed and 0 failed.                                                                             |

The first aggregate run was terminated during Vitest with exit code 143. The complete rerun returned the passing results above.

The four new Chromium checks reached the first recent link by keyboard and reported no horizontal overflow or axe violations in either list. The visual review covered all eight captures.

| Viewport and theme | Recent list                                                             | Search results                                                        |
| ------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 390 px, light      | [Recentes](screenshots/customer-lookup/customers-recent-390-light.png)  | [Search](screenshots/customer-lookup/customers-search-390-light.png)  |
| 390 px, dark       | [Recentes](screenshots/customer-lookup/customers-recent-390-dark.png)   | [Search](screenshots/customer-lookup/customers-search-390-dark.png)   |
| 1280 px, light     | [Recentes](screenshots/customer-lookup/customers-recent-1280-light.png) | [Search](screenshots/customer-lookup/customers-search-1280-light.png) |
| 1280 px, dark      | [Recentes](screenshots/customer-lookup/customers-recent-1280-dark.png)  | [Search](screenshots/customer-lookup/customers-search-1280-dark.png)  |

## Related artifacts

- [OpenSpec proposal](../../openspec/changes/archive/2026-12-08-customer-lookup/proposal.md)
- [Design](../../openspec/changes/archive/2026-12-08-customer-lookup/design.md)
- [Customer lookup delta](../../openspec/changes/archive/2026-12-08-customer-lookup/specs/customer-lookup/spec.md)
- [Tasks](../../openspec/changes/archive/2026-12-08-customer-lookup/tasks.md)
- [DistriLux web identity](../adr/0007-distrilux-web-identity-and-system-theme.md)
- [Zod without run-time code generation](../adr/0009-zod-without-run-time-code-generation.md)
- New ADR: Not applicable. The feature uses the existing transport, session and query boundaries to consume the API's feature-specific list contract. Rendering uses the existing card and chip patterns.

## Usage

Open **Clientes** as a seller, manager, or finance user. Leave the search blank to see recent customers. Enter at least two characters to see matching customers.

## Implementation notes

The recent query key uses the source kind and omits the user's ID and role, as the search key does. The existing sign-in and sign-out flows clear the query cache. A session test waits for the second user's response and checks that the first user's recent list stays hidden.

The shared cache has a 60-second freshness window. A recent or search badge can differ from a freshly updated customer record during that window.
