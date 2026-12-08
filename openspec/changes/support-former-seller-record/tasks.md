## 1. SDD

- [ ] 1.1 Validate the OpenSpec delta and map every changed scenario to an automated test before code.
- [ ] 1.2 Obtain independent Portão 1 review of the task prompt and planning artifacts.

## 2. Red

- [ ] 2.1 Write schema and API tests for both access variants, malformed title/date, missing discriminator, sensitive-field mismatch, and no partial rendering; observe assertion failures.
- [ ] 2.2 Write example source tests for search, title issued before transfer and paid after transfer, title issued after transfer excluded from FORMER_SELLER but included in FULL, 403/404, Recife dates and identity provenance; observe assertion failures.
- [ ] 2.3 Write component and route tests for title states, no titles, former-seller notice and hidden sections, 403, and blocked/allowed banners for every role; observe assertion failures.
- [ ] 2.4 Add Playwright + axe scenarios for the former seller and blocked banner, in light/dark and 390 px/desktop; observe assertion failures.

## 3. Green

- [ ] 3.1 Implement S2-21 discriminated customer schema and update fixtures, retaining FULL eligibility checks.
- [ ] 3.2 Implement synthetic transfer and titles in the example source with current/former visibility.
- [ ] 3.3 Implement title list, notice and blocked banner with DistriLux tokens, and compose FULL/FORMER_SELLER detail views.
- [ ] 3.4 Run narrow tests until all new scenarios pass.

## 4. Refactor

- [ ] 4.1 Remove duplication and narrow types without changing behavior; rerun affected tests.
- [ ] 4.2 Review interface with `citi-distrilux-design` at 390 px and desktop in light and dark schemes.

## 5. Consolidation

- [ ] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`; record real results.
- [ ] 5.2 Run strict OpenSpec validation and write the change summary; assess ADR need.
- [ ] 5.3 Obtain independent Portão 2 diff review, resolve proven blockers, and prepare PR material without publishing.
