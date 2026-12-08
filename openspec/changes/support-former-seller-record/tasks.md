## 1. SDD

- [x] 1.1 Validate the OpenSpec delta and map every changed scenario to an automated test before code.
- [x] 1.2 Obtain independent Portão 1 review of the task prompt and planning artifacts.

## 2. Red

- [x] 2.1 Write schema and API tests for both access variants, malformed title/date, missing discriminator, sensitive-field mismatch, and no partial rendering; observe assertion failures.
- [x] 2.2 Write example source tests for search, title issued before transfer and paid after transfer, title issued after transfer excluded from FORMER_SELLER but included in FULL, 403/404, Recife dates and identity provenance; observe assertion failures.
- [x] 2.3 Write component and route tests for title states, no titles, former-seller notice and hidden sections, 403, and blocked/allowed banners for every role; observe assertion failures.
- [x] 2.4 Add Playwright scenarios for former-seller and blocked-banner behavior and observe assertion failures; verify axe, themes and widths after rendering.

## 3. Green

- [x] 3.1 Implement S2-21 discriminated customer schema and update fixtures, retaining FULL eligibility checks.
- [x] 3.2 Implement synthetic transfer and titles in the example source with current/former visibility.
- [x] 3.3 Implement title list, notice and blocked banner with DistriLux tokens, and compose FULL/FORMER_SELLER detail views.
- [x] 3.4 Run narrow tests until all new scenarios pass.

## 4. Refactor

- [x] 4.1 Remove duplication and narrow types without changing behavior; rerun affected tests.
- [x] 4.2 Review interface with `citi-distrilux-design` at 390 px and desktop in light and dark schemes.

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`; record real results.
- [x] 5.2 Run strict OpenSpec validation and write the change summary; assess ADR need.
- [x] 5.3 Obtain independent Portão 2 diff review, resolve proven blockers, and prepare PR material without publishing.

## 6. Review fixes

- [ ] 6.1 Red: cover sample credit derived from sample titles on several days, newest-first title order, and a relative transfer date.
- [ ] 6.2 Green: derive every FULL sample's titles from its credit figures and compute the transfer dates from the Recife day, with one transfer date shared by the record and the former-seller filter.
- [ ] 6.3 Rerun the affected tests and the repository gates.
