## 1. SDD

- [x] 1.1 Validate the contracts delta (including the distinct `sync` icon and the conditional fifth summary card after `Vencido`) and map every new scenario to a test.

## 2. Red

- [x] 2.1 Write a response-boundary test that accepts `renewed_automatically` and rejects unknown values.
- [x] 2.2 Write unit tests in `contracts-table.test.tsx` asserting `data-icon="sync"` (distinct from the other four icons) and `data-attention` `null` for `renewed_automatically`, and in `contracts-page.test.tsx` proving the 4-card vs conditional 5th-card summary behavior and sample rendering.
- [x] 2.3 Update the Playwright + axe test in `e2e/contracts.spec.ts` to cover all five situations, the five summary cards in sample mode, and scoped table assertions at 390 px and 1280 px in light and dark themes.

## 3. Green

- [x] 3.1 Accept `renewed_automatically` in the contracts response validation, map it in `situation-chip.tsx` to `{ tone: "neutral", icon: "sync" }` with label `Renovado automaticamente`, add the conditional fifth card (`alwaysShown: false`) in `contracts-summary.tsx`, and keep one date-consistent fictional sample without dead fields in `example-contracts.ts`.

## 4. Refactor

- [x] 4.1 Keep the mapping small, remove dead sample fields (`autoRenewal`), resolve `docs/changes/README.md` cleanly with `portal-navigation`, and rerun the focused tests.

## 5. Consolidation

- [x] 5.1 Review the rendered status and summary card with `citi-distrilux-design` in light and dark schemes at 390 px and 1280 px.
- [x] 5.2 Run format check, verify (including typecheck, lint, tests, strict OpenSpec validation and skills check), coverage, build and Playwright E2E; record actual outputs.
- [x] 5.3 Update the change summary using the repository template, assess ADR need, and update the PR description with verification evidence.
