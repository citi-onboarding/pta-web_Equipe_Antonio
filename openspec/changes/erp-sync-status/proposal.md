## Why

Sellers need to know when the ERP data behind a displayed credit limit was last synchronized. S1-14 adds this information to the shared portal header so users can recognize outdated data before acting on it.

## What Changes

- Show the last fully successful synchronization in the header, formatted in Recife time and Brazilian Portuguese.
- Refresh the status every five minutes while the tab is active, and at once when the user returns to the tab after five minutes.
- Highlight a late synchronization round: the last success is older than the scheduler interval plus 15 minutes, and an answer from the API obtained after that limit confirms it. The portal asks the API at the instant the limit is crossed.
- Read the scheduler interval from the public build variable `VITE_ERP_SYNC_INTERVAL_MINUTES` (default 60), so the warning follows the cron schedule chosen for each environment.
- Cover loading, unavailable status, no completed synchronization, and recovery after a failed refresh.

### In Scope

The S1-05 status consumer, its authenticated portal header integration, runtime response validation, and automated coverage.

### Out of Scope

ERP synchronization jobs and their cron schedule, credit calculations, sign-in and sign-out implementations, deployment configuration other than declaring the new build variable, and the full design token migration.

## Capabilities

### New Capabilities

- `erp-sync-status`: Display ERP data freshness and status availability in the authenticated portal.

### Modified Capabilities

None.

## Impact

- **Business:** The portal exposes the age of the last complete ERP data refresh for users making decisions based on it.
- **Security:** The browser reads only the DistriLux API with the existing portal session. The ERP credential stays on the server, as required by RN-14.
- **API contract:** The frontend consumes `GET /api/v1/erp-sync/status` from S1-05. The API contract stays intact.
- **Configuration:** `VITE_ERP_SYNC_INTERVAL_MINUTES` joins the public build variables (environment schema, `.env.example`, Dockerfile build argument, CI). Each deployment sets it to the interval of its Supabase Cron schedule and rebuilds the portal when that schedule changes.
- **Integration:** The S1-02 header is the placement. S1-04 session support and an API serving S1-05 are required for real-environment delivery.
