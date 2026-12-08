Execute Red, Green and Refactor in order for each slice (A, then B, then C). The Antonio authorized the cycle without a pause per phase for this plan (plan "portal igual ao protótipo", section 4).

## 1. SDD

- [x] 1.1 Check the API contract (`weekly-revenue`, `overdue-customers`, `monthly-revenue` on back `develop`) and the role table of the plan, and record the page, chart, band, windows, indicators and modal behavior in this change.
- [x] 1.2 Validate `redesign-dashboard-overview` with strict OpenSpec validation.

## 2. Red (the developer writes the tests first)

- [x] 2.1 Slice A, pure rules: signed weekly change, the seven-request plan and the thirteen slots with `not_covered` and failed requests, the quartile band and its labels, the greeting and the Recife date, and the fourteen-week sample data.
- [x] 2.2 Slice B, page: greeting and order of sections, chart bars and keyboard, band, older-week arrows, indicators, sales analysis card and window, overdue card and window, monthly section on page open, loading, error and no-data states, requests per role, and session isolation.
- [x] 2.3 Slice C, shared modal: opening, Escape and `Fechar`, focus return, inert page, and no movement with reduced motion.
- [x] 2.4 Run the narrowest tests of each slice and record the expected assertion failures.

## 3. Green

- [x] 3.1 Slice A: implement the pure functions and the sample coverage.
- [x] 3.2 Slice B: rebuild the page, its feature components and the chart tokens.
- [x] 3.3 Slice C: implement the modal on the native dialog with the Web Animations API.
- [x] 3.4 Update the tests and browser tests that looked for the `Painel` heading or the tabs, without weakening what they check.
- [x] 3.5 Rerun the narrow tests of each slice.

## 4. Refactor

- [x] 4.1 Remove the components the tabs used, keep the feature's API boundary and query keys, and rerun the narrow tests.

## 5. Consolidation

- [x] 5.1 Review the page with `citi-distrilux-design` in light and dark at 390 and 1536 px against the prototype captures, with sample data only, and save the captures outside git.
- [x] 5.2 Run, one at a time, `pnpm format:check`, `pnpm verify` (lint, typecheck, unit tests and strict OpenSpec validation), `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`. Browser tests on `f834c6f`, in three blocks: 284 of 285; the one failure is the `order-editor.spec.ts` timing flake that also fails on `develop` without this change.
- [x] 5.3 Write `docs/changes/redesign-dashboard-overview.md` and evaluate the need for an ADR.

Archiving waits for the Antonio's explicit confirmation.
