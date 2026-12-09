## Context

See `proposal.md`, `specs/churn-risk/spec.md`, and `specs/portal-navigation/spec.md`. The S3-01 back PR (#52) is merged on the back `develop` and authorizes both `SELLER` and `MANAGER` on `GET /api/v1/churn-risk` and `POST /api/v1/churn-risk/:customerCode/contact`. On the web `develop`, the visual refinement (#45) and Plan B1 (#53) introduced `PageHeading` eyebrows/subtitles, `FilterPanel`, `DataTable`, `SampleNotice`, `./axe`, and shared bar tokens.

## Goals / Non-Goals

**Goals:** Deliver the complete Plan B2 at-risk customers screen aligned with the approved prototype plates (24–26 and 50), preserve server ownership of portfolio authorization, match the exact S3-01 backend schema (signed integer cents and empty seller strings), prevent contact mutation races, and keep sample and provisional figures unambiguous.

**Non-Goals:** Risk scoring or CSV import, purchase-rhythm dot strips (no backend data), invented contact authorship ("Por Fernanda"), a risk indicator on `dashboard-page.tsx` (deferred to Plan B3), or mobile changes.

## Decisions

1. The `churn-risk` feature owns Zod schemas matching `pta-back/src/modules/churn-risk/churn-risk.schemas.ts`: `revenue12mCents` accepts signed safe integers (to handle returns/credit notes without breaking the list) and `seller` accepts empty strings (`z.string()`), rendering `Sem vendedor` in the table and excluding empty names from the seller `<select>`.
2. The API list request sends no `seller` query parameter. The server returns the authorized portfolio under RN-08. Manager display filters operate on returned seller names and bands only; seller users can filter by band without seeing the seller column or seller filter. The query key includes source kind, role and user ID so cached data cannot cross sessions, and sign-out clears the cache.
3. The example source derives every `lastPurchaseOn` from `todayInRecife(now())` via `addDays` so dates stay aligned with `mainReason` inside the days-rule windows (60–89 days for high, 30–59 for medium). Example codes match `example-customers.ts` synthetic codes (`EX-C-...`) so `Ver ficha` opens a valid synthetic record without exposing real data. Example contact marks are stored in the `QueryClient` cache (following `example-store.ts`) so marks survive in-tab navigation and clear automatically on sign-out.
4. Contact mutations (`markContact`) use a synchronous `useRef` lock released in `onSettled`, cancel in-flight list queries (`await queryClient.cancelQueries({ queryKey })`) before applying the validated server reply, and pass `{ code, queryKey }` in mutation variables so a session switch cannot write into the wrong cache entry. While pending, other row contact buttons are disabled. Success triggers the shared `Toast` (`role="status"`).
5. The screen uses `PageHeading`, `Card`, `FilterPanel`, `FilterField`, `DataTable` (with `needsAttention` for high risk), `StatusChip`, `Button`, `SampleNotice`, `Toast`, `QueryResult`, `formatCents`, `formatCivilDate`, and `formatCivilDayMonth`. The `Faturamento em jogo` bar sizes each positive-revenue customer block with `style={{ flexGrow }}` inside `@layer components` CSS classes in `globals.css` using existing DistriLux tokens (`--energia`, `--barra-abaixo`, `--barra-escolhida`, `--barra-raio`), zero literal colors, and zero Tailwind arbitrary values `-[...]`.
6. Known prototype-vs-design-skill trade-offs (documented per `plano-portal-igual-prototipo.md`): active band pill glow and bar glow outside the brand logo, and subtle card shadow in light mode; contrast AA (axe), visible focus, and `prefers-reduced-motion` are strictly preserved.

## Risks / Trade-offs

- S3-01 is on back `develop` and not yet on back `main` → keep `VITE_CHURN_RISK_SOURCE=example` as default until back deploys to `main`, then switch to `api` and rebuild.
- Negative `revenue12mCents` cannot take negative flex width → clamp each bar segment weight with `Math.max(0, customer.revenue12mCents)` and omit non-positive blocks from the visual bar while still showing the exact signed amount in the table.
- Concurrent list refetches during `POST /contact` → cancel queries on mutate/success so an older GET response cannot overwrite a confirmed contact.

## Migration Plan

Keep `VITE_CHURN_RISK_SOURCE=example` until S3-01 ships to production on `pta-back`, then rebuild with `VITE_CHURN_RISK_SOURCE=api`. Roll back by rebuilding with `example`.
