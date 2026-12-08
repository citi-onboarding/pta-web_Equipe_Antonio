## Why

The portal's at-risk customers route currently shows only a heading. Managers and sellers need an actionable, role-appropriate list to contact customers before they stop buying (US-027 and US-028).

## What Changes

- Show high and medium risk customers, their reason, last purchase, twelve-month revenue, calculation date and contact status.
- Let managers filter the returned list by seller and band, with high and medium counts. Let sellers see the server-limited portfolio and mark a customer contacted.
- Label provisional days-rule scores and example data explicitly. Select example or API data through a validated public environment setting.
- Show loading, empty, invalid-response and request-failure states with retry.

## Capabilities

### New Capabilities

- `churn-risk`: Portal display and contact action for the server's churn-risk list.

### Modified Capabilities

None.

## Impact

The new feature replaces `src/app/routes/at-risk-customers-page.tsx`, reads the protected `GET /api/v1/churn-risk` and writes to `POST /api/v1/churn-risk/{customerCode}/contact` according to the S3-01 OpenAPI at `be52d65`. Its public `VITE_CHURN_RISK_SOURCE` setting defaults to labelled examples. The server remains responsible for RN-08 portfolio enforcement, scoring, ordering and contact authorization. This change does not calculate risk or import scores.
