## Why

The container image sends none of the portal's security headers (S3-36-A1), and a production build accepts a plain-text remote API address, which would send the session token unencrypted (S3-36-A3).

## What Changes

- The container image sends the portal's security headers on every response, with the API origin of its build in the content security policy.
- **BREAKING** for builders: a remote `http://` value of `VITE_API_URL` now stops the build. `localhost`, `127.0.0.1` and `[::1]` stay accepted.

In scope: container delivery and the API address check. Out of scope: Vercel (already sends the headers), TLS termination, the mobile app, deploying.

## Capabilities

### New Capabilities

- `portal-delivery`: response headers of the container image and the API addresses the portal accepts.

### Modified Capabilities

None.

## Impact

Security: closes S3-36-A1 and A3. API contract: unchanged. Operations: the image must be rebuilt; testing from another device over a LAN `http://` address stops working.
