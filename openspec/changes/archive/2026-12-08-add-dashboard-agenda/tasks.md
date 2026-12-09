## 1. SDD

- [x] 1.1 Read the B3 part of the plan, the prototype captures 06–07, 14 and 39, and the current `sales-dashboard`, `portal-navigation` and `orders` specs
- [x] 1.2 Write the proposal, the delta specs and the design; validate with `openspec validate add-dashboard-agenda --strict`

## 2. Red (tests first)

- [x] 2.1 Write the tests: matters (grouping, order, limit, sentences, message, summary text) as pure-function tests
- [x] 2.2 Write the dashboard tests per role in `api` mode (routes requested, no `contracts` for finance), the card, the window, `Já tratei`, the subtitle, `Falar com`, `Resumo da semana` with a granted and a refused clipboard
- [x] 2.3 Write the menu counter tests (seller, finance, manager, admin; loading, failure and zero) and the error reporter tests
- [x] 2.4 Write the fade and negative-band tests; run them and see them fail

## 3. Green

- [x] 3.1 Implement `src/app/dashboard/agenda.ts` and the summary and message builders
- [x] 3.2 Implement the card, the windows and the heading button on `/painel`, passing the role from the router
- [x] 3.3 Implement the counters in the menu and the count in `NavigationLink`
- [x] 3.4 Implement the safe error report, the fade and the band placement

## 4. Refactor

- [x] 4.1 Remove duplication between the card and the window; keep `src/app/dashboard` free of feature-to-feature imports
- [x] 4.2 Add the new files to `tests/architecture/literal-colors.test.ts`

## 5. Consolidation

- [x] 5.1 Add Playwright + axe coverage of the matters, the windows and the counters at 390 and 1280 px in both color schemes
- [x] 5.2 Review the interface with `citi-distrilux-design` in light and dark color schemes against captures 06–07, 14 and 39
- [x] 5.3 Run `pnpm format:check`, `pnpm verify` (typecheck, lint, tests, strict OpenSpec validation), `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`
- [x] 5.4 Write `docs/changes/add-dashboard-agenda.md`
