---
change_id: harden-portal-boundary-tests
date: 2026-12-10
status: in-progress
owners: [Bruno Rodrigues]
tags: [testing, security, routing, delivery]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-10-harden-portal-boundary-tests/
---

# S3-36 Prove role access, untrusted text, delivery headers and the API address

## Objective

Prove the portal's boundaries with tests: which role opens which address, that API text never becomes markup, and what the container delivery and the production build accept.

## Change made

Tests only; no production, delivery or configuration file changed.

- `e2e/role-matrix.spec.ts`: every destination of `navigation.ts` and every parameterized route, for the four roles. Roles and labels are imported, so a new destination is covered without editing the spec; a new `:param` route fails a check until it is listed.
- `src/app/routes/untrusted-api-text.test.tsx`: markup in a customer name, order history note, finance justification, file name and triage observation is shown as text.
- `tests/delivery/nginx.test.ts`: cache rules, and one expected failure per missing security header.
- `tests/delivery/vite-build-env.test.ts`: the API addresses a build accepts, and one expected failure for a plain-text remote address.

## Resulting behavior

Not applicable: the portal behaves as before. Findings recorded:

- **S3-36-A1 (medium), fixed by [secure-portal-delivery](secure-portal-delivery.md):** `nginx.conf` sent no CSP, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, HSTS, `Cross-Origin-Opener-Policy` or `Permissions-Policy`.
- **S3-36-A2 (low), closed:** `vercel.json` declares no HSTS, but the published portal sends it.
- **S3-36-A3 (low), fixed by [secure-portal-delivery](secure-portal-delivery.md):** `vite build` accepted `VITE_API_URL=http://api.example.test`.
- No serious finding: no role saw another role's page and no API text ran as markup.

## Impact

None at run time. No API, environment variable or dependency change. The end-to-end suite gains 70 tests (about 35 s locally).

## Validations executed

Run on 2026-12-10 with Node 22 and `VITE_CUSTOMER_LOOKUP_SOURCE`, `VITE_TRIAGE_SOURCE` and `VITE_CHURN_RISK_SOURCE` set to `example`.

- `pnpm install --frozen-lockfile`: exit 0.
- `pnpm format:check`: "All matched files use Prettier code style!".
- `VITEST_MAX_WORKERS=2 pnpm verify` (typecheck, lint, tests, `openspec validate`, skills): exit 0; 170 files, 2818 tests passed, 8 expected failures; specs 20 passed, 0 failed (19 after archiving).
- `VITEST_MAX_WORKERS=2 pnpm test:coverage`: statements 97.73%, branches 95.19%, functions 98.75%, lines 98.57%.
- `pnpm build`: exit 0.
- `pnpm test:e2e`: 428 passed.
- `openspec validate harden-portal-boundary-tests --strict`: "Change 'harden-portal-boundary-tests' is valid".
- Passive check on 2026-12-10: `curl -sI https://distrilux-portal.vercel.app/entrar` answered 200 with `strict-transport-security: max-age=63072000; includeSubDomains; preload` and the headers of `vercel.json`. `distrilu-portal.vercel.app` now answers 308 to it.

Every test was shown to fail under a mutation or, for expected failures, run unmarked; results are in the commit bodies.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-10-harden-portal-boundary-tests/proposal.md)
- [Design](../../openspec/changes/archive/2026-12-10-harden-portal-boundary-tests/design.md)
- [Tasks](../../openspec/changes/archive/2026-12-10-harden-portal-boundary-tests/tasks.md)
- Specifications: Not applicable (`skip_specs: true`, no behavior change).
- ADR: Not applicable. The choices (matrix read from `navigation.ts`, `nginx.conf` read as text) are local to these tests and easy to reverse; no architecture, security model or contract changed.

## Usage

Not applicable: no consumer-facing usage.

## Implementation notes

- The A1 fix cannot copy `vercel.json` as is: `connect-src` must follow the `VITE_API_URL` of the build, or the default `http://localhost:3001` is blocked. It also needs the headers in every `location` with its own `add_header`, and a Docker build and run.
- The A3 test accepts `http://` only for `localhost` and `127.0.0.1`. That is one reading of "outside development", for the fix plan to confirm.
- `e2e/distrilux-identity.spec.ts` keeps its older, hand-copied partial role matrix.
