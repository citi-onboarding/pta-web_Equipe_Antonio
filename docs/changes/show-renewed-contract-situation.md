---
change_id: show-renewed-contract-situation
date: 2026-12-07
status: in-progress
owners: [Squad 08]
tags: [contracts, compatibility]
related_adrs: []
openspec_change: openspec/changes/show-renewed-contract-situation/
---

# Show the automatically renewed contract situation

## Objective

Keep the portal compatible with the fifth contract situation returned by S3-04 when a contract with automatic renewal is past its recorded end date.

## Change made

The contracts response validator accepts `renewed_automatically`. The situation chip displays “Renovado automaticamente” with the existing neutral style. Sample mode includes a fifth invented contract whose dates match the backend's situation rule. The portal continues to display the server's computed situation and deadline.

## Resulting behavior

- A manager can load a contract with the renewed situation without a response validation failure.
- The list labels it “Renovado automaticamente” on desktop and mobile.
- Sample mode contains all five situations, sorted by notice deadline and consistent with their dates.
- The list remains accessible at 390 px and 1280 px in both light and dark themes.

## Impact

The web response contract now accepts one additional enum value from the back API. No new route, environment variable, secret, customer data, or dependency was introduced. Roll out the compatible web version before the backend begins returning the fifth value. The existing four situations retain their labels and styling.

## Validations executed

- `pnpm lint`: exit 0.
- `pnpm typecheck`: exit 0.
- `pnpm format:check`: exit 0, `All matched files use Prettier code style!`.
- `pnpm test`: exit 0, 113 files and 1,847 tests passed.
- `pnpm test:coverage`: exit 0, 1,847 tests passed; statements 97.66%, branches 95.16%, functions 98.33%, lines 98.36%.
- `pnpm spec:validate`: exit 0, 10 items passed.
- `pnpm build`: exit 0, 405 modules transformed.
- `pnpm exec playwright test e2e/contracts.spec.ts`: exit 0, 6 tests passed, including axe at 390/1280 px in light/dark.
- `pnpm verify`: exit 0; 113 files and 1,847 tests passed, OpenSpec 10 items passed, and the skills check passed.

## Related artifacts

- [Proposal](../../openspec/changes/show-renewed-contract-situation/proposal.md)
- [Contracts delta specification](../../openspec/changes/show-renewed-contract-situation/specs/contracts/spec.md)
- [Design](../../openspec/changes/show-renewed-contract-situation/design.md)
- [Tasks](../../openspec/changes/show-renewed-contract-situation/tasks.md)
- ADR: Not applicable. The server's renewal and deadline decision is documented in the backend S3-04 ADR; this web change only accepts and labels that value.

## Usage

With `VITE_CONTRACTS_SOURCE=example`, open the manager's Contracts page to see all five fictional situations. With the API source, the page displays the server response as received.

## Implementation notes

The fifth sample uses an invented name, code and number. The portal does not infer a new end date for an automatically renewed contract.
