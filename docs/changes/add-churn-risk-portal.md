---
change_id: add-churn-risk-portal
date: 2026-12-08
status: in-progress
owners: [Kaio Ruan da Silva Barros, Equipe Antonio]
tags: [churn-risk, portal, plan-b2]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-09-add-churn-risk-portal/
---

# S3-05 At-risk customers in the portal (Plan B2)

## Objective

Replace the heading-only `/clientes-em-risco` placeholder with the full Plan B2 manager and seller experience matching the approved prototype plates (24–26 and 50) and the merged S3-01 HTTP contract (Back #52).

## Change made

- **Feature `src/features/churn-risk/`:**
  - Relaxed `churnRiskListSchema` to match `pta-back/src/modules/churn-risk/churn-risk.schemas.ts`: signed integer `revenue12mCents` (no `.nonnegative()`, supporting credit notes/returns) and `seller: z.string()` (allowing empty strings, rendered as `Sem vendedor` and excluded from the seller `<select>`).
  - Updated `example-churn-risk.ts` to derive `lastPurchaseOn` relative to `todayInRecife(now())` via `addDays` (60–89 days for high, 30–59 for medium, consistent with `mainReason`), aligned synthetic customer codes (`EX-C-...`) with `example-customers.ts` so `Ver ficha` opens valid synthetic records without exposing real data, and persisted example contact marks in the tab `QueryClient` cache (cleared automatically on sign-out).
  - Built the Plan B2 UI components using the shared DistriLux primitives: `RevenueAtStakeCard` (`Faturamento em jogo` proportional segmented bar with `style={{ flexGrow }}` and `Math.max(0, revenue12mCents)`), `ChurnRiskFilters` (inside `FilterPanel`/`FilterField` with band pills `Todas as faixas` / `Risco alto` / `Risco médio` for both roles, seller `<select>` for `MANAGER` only, and `N alto · M médio` + `X clientes · Y com contato` counts), `ChurnRiskTable` (using `DataTable` with explicit ARIA table roles at 390 px, `needsAttention` for high risk, and `Ver ficha` links to `/clientes/{customerCode}`), and `ContactButton` (`Vendedor já falou` for `MANAGER`, `Já falei` for `SELLER`).
- **Shared UI & styles:**
  - Added `src/shared/ui/toast.tsx` (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`, timer cleaned on unmount) with unit tests in `src/shared/ui/toast.test.tsx`.
  - Added `@layer components` CSS rules in `src/shared/styles/globals.css` for `.ui-toast`, `.risk-revenue-bar`, `.risk-revenue-segment`, `.risk-revenue-key`, `.risk-band-group`, and `.risk-band-pill`, respecting `prefers-reduced-motion`, CSP (`style-src 'self'`), and DistriLux semantic tokens only.
  - Registered `src/features/churn-risk`, `src/app/routes/at-risk-customers-page.tsx`, `src/app/churn-risk-source.ts`, and `src/shared/ui/toast.tsx` in `tests/architecture/literal-colors.test.ts`.
- **Route, mutation safety & router:**
  - Updated `src/app/routes/at-risk-customers-page.tsx` with `PageHeading` eyebrow (`Ritmo de compra · calculado em dd/mm`) and prototype subtitle, removed synchronous `setState` during render, distinguished empty-portfolio vs empty-filter copy, disabled sibling contact buttons while a mutation is in flight, added synchronous `useRef` lock + `queryClient.cancelQueries({ queryKey })` in `onMutate`/`onSuccess` + `{ code, companyName, queryKey }` mutation variables, and triggered `Toast` on confirmed contact (without invented authorship).
  - Narrowed `user.role` in `src/app/router.tsx` without an `as` cast, added API-mode tests in `src/app/router.test.tsx` proving `FINANCE`/`ADMIN` send zero requests to `GET /api/v1/churn-risk` and `Sair` clears cached churn-risk queries, and updated `e2e/churn-risk.spec.ts` to use `./axe` and `Tab` keyboard navigation.
- **OpenSpec:** Added the `MODIFIED` delta in `openspec/changes/archive/2026-12-09-add-churn-risk-portal/specs/portal-navigation/spec.md` removing `/clientes-em-risco` from the title-only placeholders and updated `proposal.md`, `design.md`, `tasks.md`, and `specs/churn-risk/spec.md`.

## Resulting behavior

- Both `MANAGER` and `SELLER` see the Plan B2 layout on `/clientes-em-risco`: `PageHeading` with calculation-date eyebrow and subtitle, `SampleDataNotice` in `example` mode, `Nota provisória: dias sem comprar` only when `source === "days_rule"`, `Faturamento em jogo` card, `FilterPanel`, and `DataTable` with `Ver ficha` links.
- Managers see the `Vendedor` column and filter (excluding blank seller strings and displaying `Sem vendedor` in cells) and can record contact via `Vendedor já falou`; sellers see only the server-authorized portfolio without seller filter/column and record contact via `Já falei`.
- Confirmed contacts display `Contato registrado` + `Contato em dd/mm...` (without invented authorship), update `Faturamento em jogo`, and announce a `Toast` (`role="status"`). Failed or mismatched contact responses keep the button available and announce `role="alert"`.
- `FINANCE` and `ADMIN` receive the no-access page with zero requests to `GET /api/v1/churn-risk`. Signing out clears cached API and example churn-risk state.
- `dashboard-page.tsx` was intentionally left untouched so Plan B3 can wire the dashboard risk indicator cleanly after merge.

## Impact

The route `/clientes-em-risco` changes for `MANAGER` and `SELLER`; the existing role guard stays enforced. API mode reads `GET /api/v1/churn-risk` and posts to `POST /api/v1/churn-risk/{customerCode}/contact` using the protected client. Back #52 (S3-01) is merged on `pta-back`'s `develop` and authorizes both `SELLER` and `MANAGER`, but `VITE_CHURN_RISK_SOURCE=example` must remain the production default until S3-01 deploys to `pta-back`'s `main`.

## Validations executed

- Focused Vitest (`churn-risk`, `toast`, `at-risk-customers-page`, `router.test.tsx`, `literal-colors`, `distrilux-token-usage`, `theme-styles`): 8 files, 181 tests passed.
- `pnpm --pm-on-fail=ignore format:check`: `All matched files use Prettier code style!`
- `pnpm --pm-on-fail=ignore verify` (`typecheck`, `lint`, `vitest run`, `spec:validate`, `skills:check`): `tsc --noEmit` exit 0; `eslint .` exit 0; 137 test files, 2,094 tests passed (rerun of 2 generator tests after transient Windows sandbox `EPERM` on `mkdir` passed 6/6); `openspec validate --all --strict` 12 passed / 0 failed; `skills:check` passed.
- `pnpm --pm-on-fail=ignore exec vitest run --coverage --maxWorkers 2`: 137 files, 2,094 tests passed; overall coverage 97.8% statements, 95.03% branches, 98.66% functions, 98.49% lines (`toast.tsx` 100%).
- `pnpm --pm-on-fail=ignore build`: `tsc --noEmit` + Vite production build succeeded (449 modules transformed).
- Playwright E2E (`e2e/churn-risk.spec.ts` and `e2e/distrilux-identity.spec.ts`): 120/120 Chromium tests passed (`churn-risk.spec.ts` 6/6 including WCAG 2.1 A/AA via `./axe` and zero horizontal overflow at 390 px and 1280 px in light and dark themes; `distrilux-identity.spec.ts` 114/114).

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-09-add-churn-risk-portal/proposal.md)
- [Churn-risk specification](../../openspec/changes/archive/2026-12-09-add-churn-risk-portal/specs/churn-risk/spec.md)
- [Portal-navigation delta](../../openspec/changes/archive/2026-12-09-add-churn-risk-portal/specs/portal-navigation/spec.md)
- [Design](../../openspec/changes/archive/2026-12-09-add-churn-risk-portal/design.md)
- [Tasks](../../openspec/changes/archive/2026-12-09-add-churn-risk-portal/tasks.md)
- ADR: Not applicable. The source switch, injected client, `Toast`, and bar tokens extend existing portal patterns without introducing a new durable boundary, dependency, or security invariant.

## Usage

Open `/clientes-em-risco` as a manager or seller. `VITE_CHURN_RISK_SOURCE=example` shows explicitly labelled synthetic records linked to `example-customers.ts`. After S3-01 is deployed to `pta-back`'s `main`, set `VITE_CHURN_RISK_SOURCE=api` and rebuild the portal.

## Implementation notes

- **Known prototype vs design-skill trade-offs (per `plano-portal-igual-prototipo.md`):** active band filter pill and revenue-at-stake segments carry glow (`--brilho-botao` / `--brilho-barra`) outside the brand logo, and cards keep the approved light-mode shadow (`--sombra-cartao`). WCAG 2.1 AA contrast (`./axe`), visible focus outlines, and `prefers-reduced-motion` are strictly preserved; `RiskBandChip` keeps `bad`/`warn` tones with distinct icons (`alert`/`warning`) rather than brand blue.
- **Intentionally out of scope (no backend data):** the purchase-rhythm dot strip and `"Por Fernanda"` contact author line from the prototype are omitted because the S3-01 backend does not provide those fields.
