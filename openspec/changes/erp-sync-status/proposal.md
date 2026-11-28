## Why

Sellers need to know when the ERP data behind a displayed credit limit was last synchronized. S1-14 adds this information to the shared portal header so users can recognize outdated data before acting on it.

## What Changes

- Show the last fully successful synchronization in the header, formatted in Recife time and Brazilian Portuguese.
- Refresh the status every five minutes while the tab is active. Highlight data older than one hour.
- Cover loading, unavailable status, no completed synchronization, and recovery after a failed refresh.

### In Scope

The S1-05 status consumer, its authenticated portal header integration, runtime response validation, and automated coverage.

### Out of Scope

ERP synchronization jobs, credit calculations, sign-in and sign-out implementations, deployment configuration, and the full design token migration.

## Capabilities

### New Capabilities

- `erp-sync-status`: Display ERP data freshness and status availability in the authenticated portal.

### Modified Capabilities

None.

## Impact

- **Business:** The portal exposes the age of the last complete ERP data refresh for users making decisions based on it.
- **Security:** The browser reads only the DistriLux API with the existing portal session. The ERP credential stays on the server, as required by RN-14.
- **API contract:** The frontend consumes `GET /api/v1/erp-sync/status` from S1-05. The API contract stays intact.
- **Integration:** The S1-02 header is the placement. S1-04 session support and an API serving S1-05 are required for real-environment delivery.
