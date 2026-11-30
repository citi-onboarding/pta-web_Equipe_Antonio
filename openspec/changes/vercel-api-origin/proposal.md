## Why

The API is online at `https://distrilux-production.up.railway.app`, but the portal cannot reach it: the content security policy on Vercel allows `connect-src 'self'` only. ADR-0005 requires the release that sets `VITE_API_URL` to add that exact origin to `connect-src`.

## What Changes

- Add `https://distrilux-production.up.railway.app` to `connect-src` in `vercel.json`.
- Tighten the delivery guard test, `tests/delivery/vercel.test.ts`: `connect-src` must be exactly `'self'` and that origin, so a missing, misspelled, or extra origin fails the build.
- Update the README section on delivery, which still says the API has no address.
- Scope excludes:
  - any change under `src/`;
  - every other CSP directive and header;
  - `nginx.conf` and the Dockerfile;
  - the Vercel project variables, which are set in the dashboard.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No spec-level behavior changes: ADR-0005 already requires this origin, and the portal behaves as its specs describe once it can reach the API. The change sets `skip_specs: true`.

## Impact

- **Business:** the client can sign in on the published portal after the next release.
- **Security:** the portal may now send requests, including the session token, to this one origin besides its own. No wildcard is added.
- **API contract:** none. The API already allows the portal origin in `CORS_ORIGINS`.
- **Delivery:** takes effect on the next production deployment from `main`, which also embeds `VITE_API_URL` and `VITE_SALES_DASHBOARD_SOURCE`.
