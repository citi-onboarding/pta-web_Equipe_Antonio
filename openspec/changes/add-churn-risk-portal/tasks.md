## 1. SDD

- [x] 1.1 Confirm the S3-01 contract (Back #52), Plan B2 prototype plates (24–26, 50), and repository conventions.
- [x] 1.2 Update `add-churn-risk-portal` OpenSpec artifacts and add the `portal-navigation` `MODIFIED` delta; validate strictly.

## 2. Red

- [x] 2.1 Write failing unit tests for `Toast`, signed cents / empty seller schema handling (47.2), relative example dates across distant days (47.6), and example cache persistence across remounts (47.7).
- [x] 2.2 Write failing route tests for Plan B2 layout (`PageHeading` eyebrow/subtitle, `Faturamento em jogo` card, `FilterPanel`, `DataTable`, `Ver ficha` links, manager + seller contact with `Toast`), `markContact` race protection (`cancelQueries`, synchronous lock, disabling sibling buttons) (47.3, 47.7), and `router.test.tsx` API guard for `FINANCE`/`ADMIN` and cache clear on sign-out (47.4).
- [x] 2.3 Update Playwright + axe coverage (`./axe`, keyboard Tab, manager + seller flows, WCAG 2.1 AA at 390/1280 px in light/dark) (47.5).

## 3. Green

- [x] 3.1 Add `src/shared/ui/toast.tsx`, CSS classes in `src/shared/styles/globals.css`, and register churn-risk targets in `tests/architecture/literal-colors.test.ts` (47.1).
- [x] 3.2 Update `churn-risk` schema, relative example source with `QueryClient`-backed marks, and B2 components (`RevenueAtStakeCard`, `ChurnRiskFilters`, `ChurnRiskTable`, `ContactButton`).
- [x] 3.3 Update `at-risk-customers-page.tsx`, `churn-risk-source.ts`, and `router.tsx` (removing `as` cast).

## 4. Refactor & Verification

- [x] 4.1 Run focused Vitest suites, `format:check`, `verify`, `test:coverage`, `build`, and Playwright E2E (`churn-risk.spec.ts` and `distrilux-identity.spec.ts`) strictly in series.
- [x] 4.2 Update `docs/changes/add-churn-risk-portal.md` with Plan B2 details, design trade-offs, and exact verification outputs.
