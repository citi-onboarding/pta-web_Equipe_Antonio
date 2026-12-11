---
change_id: secure-portal-delivery
date: 2026-12-10
status: in-progress
owners: [Bruno Rodrigues]
tags: [security, delivery, environment]
related_adrs: [ADR-0013]
openspec_change: openspec/changes/archive/2026-12-10-secure-portal-delivery/
---

# S3-36 Security headers in the container and an encrypted API address

## Objective

Close findings S3-36-A1 (the container image sent no security header) and S3-36-A3 (a build accepted a plain-text remote API address).

## Change made

- `security-headers.conf`: the headers of `vercel.json` plus HSTS, included at `server` level and in each `nginx.conf` location that adds its own header.
- `scripts/render-security-headers.mjs`, run by the Dockerfile, writes the origin of `VITE_API_URL` into `connect-src`. The result is copied outside `conf.d`.
- `src/shared/lib/env/schema.ts`: `VITE_API_URL` must be `https://`, or `http://` on `localhost`/`127.0.0.1`/`[::1]`. The check uses `new URL` inside `try`, not `URL.canParse`, so the portal still opens on Safari 16.4 and Chrome 111 (the oldest browsers of the build target); this rule applies in every mode, development included.
- The expected-failure marks of both findings became ordinary tests.

## Resulting behavior

- The container sends the seven security headers on pages, the health file, assets and errors.
- Its policy allows connections to the portal itself and to the API origin of the build.
- A build with a remote `http://` API address stops and names `VITE_API_URL`.

## Impact

The image must be rebuilt. Testing from another device over a LAN `http://` address stops working. The Vercel project already uses `https://`. No API contract or variable name changes; `vercel.json` is unchanged.

## Validations executed

At `b48a9d9`, Node 22, with `VITE_CUSTOMER_LOOKUP_SOURCE`, `VITE_TRIAGE_SOURCE` and `VITE_CHURN_RISK_SOURCE` set to `example`:

- `pnpm install --frozen-lockfile`: exit 0.
- `pnpm format:check`: "All matched files use Prettier code style!".
- `VITEST_MAX_WORKERS=2 pnpm verify` (typecheck, lint, tests, `openspec validate`, skills): 171 files, 2850 tests passed; specs 20 passed, 0 failed.
- `VITEST_MAX_WORKERS=2 pnpm test:coverage`: statements 97.73%, branches 95.2%, functions 98.75%, lines 98.57%.
- `pnpm build`: exit 0.
- `pnpm test:e2e`: 428 passed.
- `openspec validate secure-portal-delivery --strict`: valid.
- Image built with `--build-arg VITE_API_URL=http://localhost:3001` and run: `curl -sI` showed the seven headers on `/`, `/entrar`, `/health.json`, an asset and a missing asset (404), with the right cache rules. Signing in from Chromium reached the API with no policy violation. With the policy rendered for another origin, Chromium reported a `connect-src` violation and blocked the call.

Before the fix, 19 of the new and unmarked tests failed on the missing behavior.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-10-secure-portal-delivery/proposal.md)
- [Specification](../../openspec/specs/portal-delivery/spec.md)
- [Design](../../openspec/changes/archive/2026-12-10-secure-portal-delivery/design.md)
- [Tasks](../../openspec/changes/archive/2026-12-10-secure-portal-delivery/tasks.md)
- [ADR-0013](../adr/0013-portal-headers-and-encrypted-api-address.md)

## Usage

`docker build --build-arg VITE_API_URL=https://api.example.com -t portal .`

## Implementation notes

- A header added to `vercel.json` must be added to `security-headers.conf`.
- IPv6 loopback is accepted as `http://[::1]` (`URL.hostname` keeps the brackets).
