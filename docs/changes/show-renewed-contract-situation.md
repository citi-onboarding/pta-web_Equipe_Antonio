---
change_id: show-renewed-contract-situation
date: 2026-12-08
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

The contracts response validator accepts `renewed_automatically`. In `situation-chip.tsx`, `renewed_automatically` maps to the existing neutral `StatusChip` tone (`bg-azul-bg`, `text-ink`, `ring-azul/60`) with the distinct `sync` icon and the label “Renovado automaticamente”. In `contracts-summary.tsx`, a fifth conditional card (`alwaysShown: false`, neutral tone, `sync` icon) is added right after `Vencido` so it appears only when at least one returned contract has `renewed_automatically`. Sample mode (`example-contracts.ts`) includes a fifth invented contract (`EX-2025-018`) consistent with the backend's RN-11 rule without dead sample fields. The portal continues to display the server's computed situation and deadline without marking renewed rows for attention.

## Resulting behavior

- A manager can load a contract with the renewed situation without a response validation failure.
- The table labels it “Renovado automaticamente” with its own `sync` icon (distinct from `check`, `clock`, `alert`, and `cross`) and without an attention mark, on desktop and mobile.
- Above the table, the summary keeps the four permanent cards when no contract is renewed automatically, and adds the fifth card `Renovado automaticamente` after `Vencido` whenever at least one contract has `renewed_automatically`, with the sum matching the total rows.
- Sample mode contains all five situations and five summary cards, sorted by notice deadline and consistent with their dates.
- The list remains accessible (zero WCAG 2.1 AA axe violations and no horizontal scroll) at 390 px and 1280 px in both light and dark themes.

## Impact

The web response contract now accepts one additional enum value from the back API. No new route, environment variable, secret, customer data, or dependency was introduced. Roll out the compatible web version before the backend begins returning the fifth value. The existing four situations retain their labels, icons, attention rules, and styling.

## Validations executed

- `pnpm vitest run src/features/contracts/ src/app/routes/contracts-page.test.tsx --maxWorkers 2`: TDD Red confirmed (3 expected failures before code fix) → TDD Green exit 0 (4 files, 54 tests passed).
- `pnpm format:check`: exit 0, `All matched files use Prettier code style!`.
- `pnpm verify`: exit 0 (`tsc --noEmit`, `eslint .`, `vitest run` 127 files / 1,982 tests passed, `openspec validate --all --strict --no-interactive` 10 items passed, and `skills:check` passed).
- `pnpm test:coverage --maxWorkers 2`: exit 0, 127 files and 1,982 tests passed; statements 97.98%, branches 95.19%, functions 98.72%, lines 98.62% (`src/features/contracts/**` 100% across statements, branches, functions, and lines).
- `pnpm build`: exit 0, `tsc --noEmit` + Vite production build (428 modules transformed).
- `pnpm exec playwright test e2e/contracts.spec.ts e2e/distrilux-identity.spec.ts`: exit 0, 120 tests passed (6 in `e2e/contracts.spec.ts`, 114 in `e2e/distrilux-identity.spec.ts`), including axe WCAG 2.1 AA checks at 390 px and 1280 px in light and dark schemes.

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
