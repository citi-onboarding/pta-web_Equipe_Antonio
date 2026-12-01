---
change_id: vercel-api-origin
date: 2026-11-30
status: shipped
owners: [AntonioNetoG]
tags: [deployment, security, vercel]
related_adrs: [ADR-0005]
openspec_change: openspec/changes/archive/2026-11-30-vercel-api-origin/
---

# Allow the DistriLux API in the portal's content security policy

## Objective

Let the published portal reach the API, which is online at `https://distrilux-production.up.railway.app`.

## Change made

- `vercel.json`: `connect-src` gains that exact origin. No other directive or header changes.
- `tests/delivery/vercel.test.ts`: `connect-src` must be exactly `'self'` and the API origin. This replaces the weaker rule that accepted any HTTPS origin.
- README: the delivery section records the API address and what changes with it.

## Resulting behavior

- The portal may send requests to itself and to the DistriLux API.
- A request to any other origin is still blocked by the browser.

## Impact

- The API origin is now written in `connect-src` and in the Vercel variable `VITE_API_URL`. Both change together.
- The Vercel variables `VITE_API_URL` and `VITE_SALES_DASHBOARD_SOURCE=api` were set on 2026-11-30 and take effect on the next production deployment. After it, `/painel` and `/clientes-em-atraso` show data from the API, not sample data.
- No change under `src/`, and no change to the API contract.

## Validations executed

- **Red:** `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  1 failed | 8 passed (9)`.
- **Green and Refactor:** the same command — `Tests  9 passed (9)`. No structural change was needed.
- **Format:** `pnpm format:check` — passed.
- **Verify:** `pnpm verify` — `Tests  401 passed (401)`, `Totals: 7 passed, 0 failed (7 items)`.
- **Coverage:** `pnpm test:coverage --maxWorkers 2` — `Tests  401 passed (401)`, statements 97.42%, branches 94.15%, functions 96.59%, lines 97.84%.
- **Build:** `pnpm build` — built.
- **OpenSpec:** `openspec validate vercel-api-origin --strict` — valid.
- **Browser:** the production build, made with the production values, served locally with the `vercel.json` headers and driven in Chromium:
  - a request to the API raised no CSP violation and reached it. The API refused the `no-cors` probe through `Cross-Origin-Resource-Policy`, which does not apply to the portal's CORS requests;
  - a request to `https://example.com` raised a `connect-src` violation;
  - one `script-src eval` violation appears on load. The current production build raises it too, and the page renders. It matches Zod's `eval` availability probe (not traced).
- **Not run:** `pnpm test:e2e` and the Docker image, because nothing visible, routed, or served by Nginx changes. Sign-in against the published API can only be checked after the release.

## Delivery (2026-11-30)

- Pull request #18 was merged into `develop` and published by release #19 (`main` `12064cb`).
- Checked on the published portal: `connect-src` carries the API origin, the API accepts the portal origin and sends no `Access-Control-Allow-Origin` to another one. The project manager then tested the accounts and reported no problem.
- ADR evaluation: not applicable. This applies ADR-0005, which already requires the exact API origin in `connect-src`.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-11-30-vercel-api-origin/proposal.md)
- [Tasks](../../openspec/changes/archive/2026-11-30-vercel-api-origin/tasks.md)
- [ADR-0005](../adr/0005-portal-hosting-on-vercel.md)

## Usage

Not applicable.

## Implementation notes

Rollback: redeploy the previous Vercel deployment.
