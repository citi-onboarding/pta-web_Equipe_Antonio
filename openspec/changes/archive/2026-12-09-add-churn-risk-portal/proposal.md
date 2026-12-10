## Why

The portal's at-risk customers route currently shows only a heading. Managers and sellers need an actionable, role-appropriate list matching the approved prototype (Plan B2) to monitor revenue at stake and record outreach before customers stop buying (US-027 and US-028).

## What Changes

- Replace the `/clientes-em-risco` placeholder with the full B2 at-risk customers experience: heading with calculation-date eyebrow and prototype subtitle, `Faturamento em jogo` segmented bar card, shared `FilterPanel` and `DataTable`, and `Ver ficha` links to `/clientes/{customerCode}`.
- Show high and medium risk customers, their reason, last purchase, signed twelve-month revenue, calculation date and contact status, matching the shipped S3-01 backend contract (including empty seller names and signed cents).
- Let managers and sellers filter by band (`Todas as faixas`, `Risco alto`, `Risco médio`), let managers filter by non-empty returned sellers, show high/medium and client/contacted counts, and let both sellers (`Já falei`) and managers (`Vendedor já falou`) record contact with a shared `Toast` confirmation.
- Label provisional days-rule scores and example data explicitly, derive example dates relative to the Recife business day, and persist example contact marks in the tab `QueryClient` cache until sign-out.
- Select example or API data through the validated public `VITE_CHURN_RISK_SOURCE` environment setting, and show loading, empty, invalid-response and request-failure states with retry.

## Capabilities

### New Capabilities

- `churn-risk`: Portal display, revenue-at-stake overview, filters, and contact action for the server's churn-risk list.

### Modified Capabilities

- `portal-navigation`: Remove `/clientes-em-risco` from the title-only placeholder list now that it renders the at-risk customers experience.

## Impact

The feature replaces `src/app/routes/at-risk-customers-page.tsx`, adds a shared `src/shared/ui/toast.tsx` component, reads the protected `GET /api/v1/churn-risk` and writes to `POST /api/v1/churn-risk/{customerCode}/contact` according to the merged S3-01 back contract (Back #52, authorizing both `SELLER` and `MANAGER`). Its public `VITE_CHURN_RISK_SOURCE` setting defaults to labelled examples. The server remains responsible for RN-08 portfolio enforcement, scoring, ordering and contact authorization. This change does not calculate risk, import scores, or modify `dashboard-page.tsx`.
