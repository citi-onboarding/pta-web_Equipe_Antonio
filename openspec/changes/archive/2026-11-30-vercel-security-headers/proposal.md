## Why

The portal now runs on Vercel (Hobby plan), built from `main`, at the client-facing address. Vercel serves the static build with no security headers besides HSTS, and the portal keeps its session token in `sessionStorage` (ADR-0002), so an injected script could read the token. A strict Content Security Policy and the usual browser hardening headers close that gap before real users sign in.

## What Changes

- Add a `headers` section to `vercel.json`. The `/(.*)` rule sends:
  - a Content Security Policy that allows only resources served by the portal itself. `connect-src` also lists the API origin of the deployment, written as an exact `https://` origin;
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin`, and a `Permissions-Policy` that turns off camera, microphone, geolocation, payment, and USB.
- Match the cache rules that `nginx.conf` already applies:
  - hashed files under `/assets/` are cached for a year as immutable;
  - `/health.json` is never cached.
- Add a delivery guard test, `tests/delivery/vercel.test.ts`. It fails when:
  - the SPA rewrite disappears;
  - a required header is missing;
  - any CSP directive allows a wildcard, `'unsafe-inline'`, or `'unsafe-eval'`;
  - `connect-src` lists a non-HTTPS origin;
  - `index.html` gains an inline script.
- Record the Vercel hosting decision in an ADR and update the README section on static delivery.
- Scope excludes:
  - any change under `src/`;
  - `nginx.conf` and the Dockerfile, which stay for container delivery;
  - Vercel project settings (production branch, build command, variables), which are recorded in the ADR and set in the dashboard;
  - a CSP report endpoint.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No spec-level behavior changes: the portal renders and behaves the same, and the change only adds response headers. The change sets `skip_specs: true`.

## Impact

- **Business:** none visible to users. Their sessions are harder to steal.
- **Security:**
  - the CSP blocks inline and third-party scripts and framing;
  - every new external origin the portal calls (the API, later an analytics or font host) must be added to the CSP on purpose, or the browser blocks it.
- **API contract:** none. When the API gets its address, `connect-src` must list that exact origin in the same release that sets `VITE_API_URL`.
- **Delivery:** Vercel applies the headers on the next production deployment from `main`.
