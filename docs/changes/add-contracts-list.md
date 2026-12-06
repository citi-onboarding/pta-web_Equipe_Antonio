---
change_id: add-contracts-list
date: 2026-12-04
status: in-progress
owners: [Kaio]
tags: [contracts, portal, accessibility]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-06-add-contracts-list/
---

# S2-16 Contracts list in the portal

## Objective

Let the sales manager see every supply contract with its notice deadline and the situation the server computed for it, so that each renewal decision is taken in time (PRD US-021, RN-11). The `/contratos` page showed only a title. The API route from pta-back S2-15 is on back `develop` (`8223132`), and its schema was checked against this screen on 2026-12-06. The screen still ships with labelled sample data: The default stays `example` until the back release is live in production and the contracts import there prints `Imported N contracts.`; then set `VITE_CONTRACTS_SOURCE=api` and redeploy. The real call is ready and tested.

## Change made

- New feature `src/features/contracts/`:
  - Zod schema of the S2-15 `ContractList` response: four situations as an enum, civil dates with `z.iso.date()`;
  - `getContracts` for `GET /api/v1/contracts` through the injected client, and a `ContractsSource` that is either `api` or `example`;
  - invented sample contracts, dated relative to today in Recife and consistent with RN-11;
  - query options keyed by source kind;
  - components: the table, the situation chip, and the loading, error and sample states.
- `src/app/contracts-source.ts` reads the new public build setting `VITE_CONTRACTS_SOURCE`, which is `example` or `api` and defaults to `example`. It binds the real source to the protected client, which sends the session token. `src/app/routes/contracts-page.tsx` renders the page.
- `Vencido` uses the shared `StatusChip` `neutral` tone (`bg-surface-alt text-ink`, glyph `•`). This branch had added its own neutral tone; `develop` gained one from S2-09 in the meantime, and the merge kept that one. `status-chip.test.tsx` gains checks that the four tones have distinct glyphs and colours.
- The table keeps table semantics at every width. Below `sm`:
  - the header row is visually hidden;
  - each row becomes a two-column block;
  - each cell shows a visual label marked `aria-hidden`;
  - the table, row groups, rows, column headers and cells carry explicit ARIA roles, because WebKit can drop the implicit table semantics when `display` changes. Still to check by hand: VoiceOver on an iPhone at 390 px reads each cell with its column name.
- Environment: the schema, `env.ts`, `.env.example`, the `Dockerfile` build argument and `ENV`, the README table, and `playwright.config.ts` gain `VITE_CONTRACTS_SOURCE`. A delivery test now also checks the `ENV` instruction.
- The `portal-navigation` delta removes `/contratos` from the title-only destinations, and `/sincronizacao` too, which has had content since #36 (`erp-sync-status`).

## Resulting behavior

- A manager opening `/contratos` sees `Situação em dd/mm/aaaa` and a row per contract, in the API's order (nearest notice deadline first). Each row shows the company name, the number, the end of validity and the notice deadline as `dd/mm/aaaa`, and the situation.
- Situations come from the server and are never recomputed in the browser:
  - `Em dia` uses the `ok` tone and the glyph ✓;
  - `Avisar até <notice deadline>` uses the `warn` tone and the glyph !;
  - `Prazo de aviso vencido` uses the `bad` tone and the glyph ×;
  - `Vencido` uses the `neutral` tone and the glyph •.
- An amended contract shows the outlined `Aditivo` mark next to its number.
- An empty list shows `Nenhum contrato cadastrado` and no table.
- In `api` mode, any of these shows `Não foi possível carregar os contratos.` with `Tentar de novo`, never rows or samples:
  - a network failure;
  - an HTTP error;
  - a body outside the contract, such as an unknown situation or a `dd/mm/aaaa` date.

  `Tentar de novo` repeats the request.

- In `example` mode the page shows `Contratos inventados · a lista real ainda não está ligada.` and sends no contracts request.
- Sellers, finance users and admins see the no-access page at `/contratos`, and no contracts request is sent.

## Impact

- **Routes and navigation:** `/contratos` is no longer a title-only page. Access is unchanged: MANAGER only in the portal, and MANAGER only again on the server.
- **API contract:** consumes the S2-15 contract (`contracts.schemas.ts` and `openapi.json` on pta-back `develop` `8223132`, PR #25) without changes; the schema was checked field by field on 2026-12-06.
- **Merge order:** `CONTRIBUTING.md` asks the API to merge first; pta-back PR #25 is on back `develop` (`8223132`). The default stays `example` until the back release is live in production and the contracts import there prints `Imported N contracts.`; then set `VITE_CONTRACTS_SOURCE=api` and redeploy.
- **Environment and delivery:** a new public build setting. The image declares it as a build argument with default `example`, so a deployment without it keeps sample mode. Switching to real data takes a build argument (`VITE_CONTRACTS_SOURCE=api`) and a redeploy; rollback is setting it back to `example`.
- **Shared code:** none changed in behaviour; `StatusChip` keeps the tones already on `develop`.
- **OpenSpec:** the `portal-navigation` delta is a MODIFIED of the requirement now in `openspec/specs/portal-navigation/spec.md`, rewritten from the main spec after merging `develop`.
- **Risk:** medium, as the task card says: a screen with real commercial data and no personal data. No secret is involved.

## Validations executed

Node v22.23.2. The outputs were observed in this branch on 2026-12-04; logs are kept outside the repository with the task evidence.

- `pnpm exec openspec validate add-contracts-list --strict --no-interactive` → `Change 'add-contracts-list' is valid`.
- `pnpm format:check` → `All matched files use Prettier code style!`.
- `pnpm verify` (typecheck, lint, test, spec:validate, skills:check) → `Tests 858 passed (858)`, `Totals: 12 passed, 0 failed (12 items)`, `✓ 17 skills espelhadas`.
- `pnpm test:coverage`:
  - first run: `1 failed | 857 passed`. The failure was a 5-second timeout in `src/app/order-flow.test.tsx` (S2-03, untouched here) under coverage instrumentation;
  - second run: `Tests 858 passed (858)`, `All files | 97.43 | 94.22 | 97.77 | 98.07`.
- `pnpm build` → `✓ built in 1.38s`.
- `pnpm test:e2e` → `155 passed (2.7m)`. This includes `e2e/contracts.spec.ts`: axe with no violation and no horizontal scroll at 390 and 1280 px, in light and dark.
- `docker build --build-arg VITE_CONTRACTS_SOURCE=example .`:
  - first run: failed with `can't find = in "\\n"`, because of a literal `\n` in the `ENV` instruction. A delivery test now covers it, and the instruction is fixed;
  - second run: exit 0. The container answered `/health.json` 200 and `/contratos` 200.
- TDD evidence is in the task evidence. It includes three reverted mutations, each caught by the tests: sorting by date, recomputing the situation, and fetching contracts from the no-access page.

After the Gate 2 fix (head `8510951`, one test added): `pnpm format:check` exit 0 and `pnpm verify` `Tests 860 passed (860)`. `pnpm test:coverage` did not close green there. A 5-second timeout hit `src/app/order-flow.test.tsx` (twice) and `tests/generators/check-agent-skills.test.ts` (once). Both are outside this diff and pass alone. The same `order-flow` timeout happens on the base `7f69e6f` in two coverage runs (`1 failed | 801 passed`), so it was there before this change. The last fully green coverage run is the one above.

After merging `develop` `0abfcc4` (2026-12-05): conflicts in the environment files, README, router test, colour guard and status chip were resolved by keeping both sides, except the chip, where `develop`'s neutral tone was kept. Results: `openspec validate --strict` valid; `pnpm format:check` exit 0; `pnpm verify` `Tests 1180 passed (1180)`, `Totals: 9 passed, 0 failed (9 items)` on the second run. The first run had 3 timeouts in untouched `order-flow.test.tsx` and `providers.test.tsx`, which pass alone (`99 passed`, twice). `pnpm build` `✓ built in 1.04s`; `pnpm test:e2e` `178 passed (3.4m)`, with the four screenshots refreshed; `pnpm test:coverage` `1 failed | 1179 passed`, the same pre-existing `order-flow` timeout.

## Related artifacts

- Proposal: `openspec/changes/archive/2026-12-06-add-contracts-list/proposal.md`
- Specs: `openspec/changes/archive/2026-12-06-add-contracts-list/specs/contracts/spec.md`, `openspec/changes/archive/2026-12-06-add-contracts-list/specs/portal-navigation/spec.md`
- Design: `openspec/changes/archive/2026-12-06-add-contracts-list/design.md`
- Tasks: `openspec/changes/archive/2026-12-06-add-contracts-list/tasks.md`
- Screenshots: `docs/changes/screenshots/add-contracts-list/` (390 and 1280 px, light and dark)
- ADR: Not applicable. The change adds a feature that reads an existing API contract, a public build setting that follows the established `VITE_*_SOURCE` pattern, reusing the existing neutral status-chip tone. None of these changes a durable boundary or data contract, adds a dependency or provider, or sets a security, privacy or compatibility invariant. Each is local and reversible, so no ADR trigger in `docs/adr/README.md` applies.

## Usage

Build with `VITE_CONTRACTS_SOURCE=example` (the default) to show labelled samples. Once the back release is live in production and the contracts import there prints `Imported N contracts.`, build with `VITE_CONTRACTS_SOURCE=api` and redeploy; changing a runtime variable alone does not update the browser bundle. Sign in as a manager and open `Contratos`.

## Implementation notes

- The sample source is the stand-in server: it fixes each situation from date offsets chosen away from the 30-day boundary. A test checks it against RN-11 at several Recife instants. The page itself never compares dates.
- The error copy follows the task card (`Tentar de novo`), while the dashboard keeps `Tentar novamente`. Both are the owner's decisions of 2026-12-04.
