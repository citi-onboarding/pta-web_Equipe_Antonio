## 1. SDD

- [ ] 1.1 Validate the contracts delta and map every new scenario to a test.

## 2. Red

- [ ] 2.1 Write a response-boundary test that fails because `renewed_automatically` is currently rejected.
- [ ] 2.2 Write a contracts-page test that fails because the renewed label is absent; add a fifth fictional sample and a browser/axe case that renders all five labels at phone and desktop widths in both themes.

## 3. Green

- [ ] 3.1 Add the fifth value to the contracts response validation, map it to the existing neutral `StatusChip` with the Portuguese label, and include one date-consistent fictional sample.

## 4. Refactor

- [ ] 4.1 Keep the mapping small and direct; rerun the focused tests after any cleanup.

## 5. Consolidation

- [ ] 5.1 Review the rendered status with `citi-distrilux-design` in light and dark schemes at 390 px and 1280 px.
- [ ] 5.2 Run format check, verify (including typecheck, lint, tests and strict OpenSpec validation), coverage, build and E2E; record actual outputs.
- [ ] 5.3 Write the change summary using the repository template and assess ADR need; prepare the PR evidence without publishing.
