## Why

The portal's boundaries are only partly proven: end-to-end access denial covers the seller alone, nothing shows that API text renders as text, and the container delivery and build-time API address have no check at all (task S3-36).

## What Changes

- End-to-end matrix of every route for the four roles, read from `src/app/navigation.ts`.
- Component tests (MSW) proving that markup received from the API renders as text.
- Delivery tests for `nginx.conf` headers and for the API address accepted by `vite build`.
- Findings S3-36-A1 and A3 recorded as expected failures; A2 checked passively on the published portal.

In scope: tests only. Out of scope: any production, delivery or configuration change (each fix gets its own change), the mobile app, server permission checks and routes from unmerged pull requests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: no observable behavior changes (`skip_specs: true`).

## Impact

Business: none at runtime. Security: turns the portal guard, text rendering and delivery gaps into executable evidence. API contract: unchanged. No new dependency or environment variable.
