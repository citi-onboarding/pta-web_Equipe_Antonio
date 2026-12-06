## 1. SDD

- [x] 1.1 Confirm the spec and design against the S2-16 card, the approved execution prompt (`tasks/S2-16/S2-16-prompt.md` outside the repository, test IDs T01–T12), PRD US-021/RN-11 and the S2-15 contract (`contracts.schemas.ts` and `openapi.json` at pta-back `71b2c42`).
- [x] 1.2 Run `pnpm exec openspec validate add-contracts-list --strict --no-interactive` and `pnpm spec:validate`.

## 2. Red (the developer writes the tests first, one slice at a time; Kaio authorized moving from phase to phase without a pause when every result is as expected)

- [x] 2.1 Slice i — environment: `VITE_CONTRACTS_SOURCE` absent → `example`; `api` and `example` accepted; `real` rejected with an error naming the variable (T01).
- [x] 2.2 Slice ii — shared chip: the `neutral` tone renders its label and glyph, and the four tones have four distinct glyphs and classes (T02).
- [x] 2.3 Slice iii — contract and transport: MSW tests for `GET /api/v1/contracts` (relative path on the API origin, Bearer header from the injected client, `500` → error, body outside the schema — unknown situation, `dd/mm/aaaa` date, missing field — → contract error) (T03); sample list accepted by the same schema for several instants, one contract per situation, an amendment, sorted like the server, `asOf` = today in Recife, every situation matching RN-11 on `asOf`, invented names and numbers (T04).
- [x] 2.4 Slice iv — table: rows in the given order with company name, number, `dd/mm/aaaa` dates and `Situação em`; the four labels with `Avisar até <noticeDeadline>`; a contradictory situation shown as sent; `Aditivo` only on amended rows; empty list message without a table (T05–T07).
- [x] 2.5 Slice v — page: `/contratos` integration tests with MSW in `api` mode (list, Bearer header, no note), network failure and error with `Tentar de novo` and no rows then success after retry, `200` outside the schema → error, and `example` mode with the note and no contracts request (T08–T09).
- [x] 2.6 Slice vi — navigation and access: `router.test.tsx` keeps SELLER and FINANCE on the no-access page at `/contratos`, adds ADMIN, and checks with a request counter that no contracts request is sent for any of them (T10); `/contratos` joins `pagesWithContent`, so "opens Contratos at /contratos" checks that the manager page shows more than the title (T10b).
- [x] 2.7 Slice vii — architecture and browser: add the contracts files to `tests/architecture/literal-colors.test.ts` (T11); write `e2e/contracts.spec.ts`: a manager opens Contratos from the menu, sees the four situations and the amendment mark in sample mode with no request; a seller typing `/contratos` sees the no-access page; axe and no horizontal scroll at 390 and 1280 px in light and dark, with screenshots; `VITE_CONTRACTS_SOURCE: "example"` fixed in `playwright.config.ts`; `e2e/distrilux-identity.spec.ts` stays green (T12).

## 3. Green

- [x] 3.1 Add `VITE_CONTRACTS_SOURCE` to `src/shared/lib/env/schema.ts`, `env.ts`, `.env.example`, `Dockerfile` and the README table.
- [x] 3.2 Add the `neutral` tone to `src/shared/ui/status-chip.tsx` (on merging `develop`, its existing S2-09 `neutral` tone was kept instead).
- [x] 3.3 Create `src/features/contracts/` (`types/`, `api/`, `lib/example-contracts.ts`, `queries/`, `components/`), starting from `pnpm gen:feature contracts` and replacing the scaffold.
- [x] 3.4 Add `src/app/contracts-source.ts` and fill `src/app/routes/contracts-page.tsx`.
- [x] 3.5 Run each slice's tests after its code.

## 4. Refactor

- [x] 4.1 Simplify only where tests stay green and layer boundaries (`src/app → src/features → src/shared`) hold; no shared promotion of dashboard states in this change.

## 5. Consolidation

- [x] 5.1 Review the page with `citi-distrilux-design` in light and dark schemes at 390 px and 1280 px; copy the screenshots to `docs/changes/screenshots/add-contracts-list/`.
- [x] 5.2 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build`, `pnpm test:e2e`, the Docker image build, and `pnpm exec openspec validate add-contracts-list --strict --no-interactive`.
- [x] 5.3 Write `docs/changes/add-contracts-list.md` from `docs/templates/change.md` and record the ADR evaluation.
- [x] 5.4 Obtain the Gate 2 verdict from an independent reviewer; push, pull request and archive only on explicit request (review of 2026-12-06; Antonio confirmed the archive).
