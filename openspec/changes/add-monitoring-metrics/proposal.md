## Why

The sales manager needs to know whether the portal reduces retyping and whether triage and contacts produce results (PRD 3.2, 3.3 and 7.6, F31). The back already answers this in `GET /api/v1/monitoring-metrics` (back PR #60, S3-19); the portal has no screen for it.

## What Changes

- Add the `/metricas` route, labelled `Métricas`, open only to the MANAGER, with the aggregate figures of the four indicators per Recife month: portal share of ERP orders, credit blocks and decisions, triage corrections, and churn contacts followed by a purchase.
- Add a period filter (`De` and `Até`, month and year) that sends no query on the first load and takes the period from the server's answer.
- Show every figure exactly as the server sends it. The screen never computes a percentage from raw counts, never turns a missing figure into zero, always says why a share is unavailable and since when each source is measured.
- Show loading, empty, failure with retry, access denied and invalid-response states. No export.
- Select example or API data through one new public build setting, `VITE_MONITORING_METRICS_SOURCE` (default `example`), apart from the dashboard's.

## Capabilities

### New Capabilities

- `monitoring-metrics`: The manager's aggregate monitoring screen: period, update time, coverage, the four indicators and their states.

### Modified Capabilities

- `portal-navigation`: A `Métricas` destination for the MANAGER only.

## Impact

Reads the protected `GET /api/v1/monitoring-metrics?from&to` of the back PR #60 (merged as `c1bf4b6`; schemas checked on the back `develop` at `0057163`). The server decides access (RN-08); the web hides the menu entry and shows the access-denied state on a 403. No back, mobile or `dashboard-page.tsx` change, no new dependency, one new public build setting (`VITE_MONITORING_METRICS_SOURCE`).
