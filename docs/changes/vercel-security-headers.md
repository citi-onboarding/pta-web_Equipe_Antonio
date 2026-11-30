---
change_id: vercel-security-headers
date: 2026-11-30
status: shipped
owners: [AntonioNetoG]
tags: [deployment, security, vercel]
related_adrs: [ADR-0005]
openspec_change: openspec/changes/archive/2026-11-30-vercel-security-headers/
---

# Security headers for the portal on Vercel

## Objective

Protect the session token that the portal keeps in `sessionStorage` now that the portal runs on Vercel. A strict Content Security Policy and the usual browser hardening headers do this, and a test enforces them on every pull request.

## Change made

- `vercel.json` keeps the SPA rewrite and gains a `headers` section with three rules.
  - **Every path (`/(.*)`):**
    - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;
    - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cross-Origin-Opener-Policy: same-origin`;
    - a `Permissions-Policy` that turns off camera, microphone, geolocation, payment, and USB.
  - **`/assets/(.*)`:** `Cache-Control: public, max-age=31536000, immutable`.
  - **`/health.json`:** `Cache-Control: no-store`.
- `tests/delivery/vercel.test.ts` guards the rewrite, the CSP directives, the hardening headers, and the cache rules. It also keeps `index.html` free of inline scripts.
- The two logos in `src/shared/assets/brand/` set their colors with `fill` attributes instead of `style` attributes. Firefox applies `style-src` inside an SVG shown through `<img>` and would draw them black. The colors are the same as before.
- The guard test also keeps every SVG under `src/` free of inline styles.
- ADR-0005 records the Vercel hosting, the branch protection, and the CSP rules.
- The README gains a "Delivery on Vercel" section.

## Resulting behavior

- The portal renders as before. Its own scripts, stylesheet, and logo load without CSP violations.
- The browser blocks:
  - scripts, styles, and fonts from other origins;
  - inline scripts;
  - embedding the portal in a frame.
- The browser blocks requests to an origin that is not listed in `connect-src`.
  - Until the API origin is added, a sign-in attempt is blocked, and the form shows "Não foi possível entrar agora. Tente novamente em instantes."
  - Today `VITE_API_URL` is unset on Vercel, so the outcome matches the current production behavior, where the request to `localhost` fails.

## Impact

- **No code change under `src/` and no API contract change.** Only the two logo files change, with identical rendering.
- **API go-live:** the release that sets `VITE_API_URL` in Vercel must add the exact API origin to `connect-src`. Otherwise every API call is blocked.
- **New dependencies:** a dependency that injects inline styles or scripts, or calls a new origin, needs a policy update and a guard test update.
- **Container delivery:** the Dockerfile and `nginx.conf` are unchanged and do not send these headers.

## Validations executed

- **Red:** `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  5 failed | 3 passed (8)` against the previous `vercel.json`.
- **Review fix (SVG styles):** Red `Tests  1 failed | 8 passed (9)` with the old logos; Green `Tests  9 passed (9)`.
- **Green:** `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  8 passed (8)`.
- **Format:** `pnpm format:check` — "All matched files use Prettier code style!"
- **Verify:** `pnpm verify` (typecheck, lint, tests, OpenSpec, skills) — `Test Files  46 passed (46)`, `Tests  400 passed (400)`, `Totals: 7 passed, 0 failed (7 items)`.
- **Coverage:** `pnpm test:coverage --maxWorkers 2` — `Tests  400 passed (400)`, statements 97.26%, branches 93.87%, functions 96.59%, lines 97.68%. Two workers avoid the known timing flakiness of the suite under load.
- **Build:** `pnpm build` — built.
- **OpenSpec:** `openspec validate vercel-security-headers --strict` — "Change 'vercel-security-headers' is valid".
- **Browser:**
  - a local Node server applied the `vercel.json` headers and rewrite to `dist`;
  - in Chrome, `/entrar` loaded with no violation, and `/painel` redirected to `/entrar`;
  - a sign-in attempt produced exactly one violation, `connect-src http://localhost:3001/api/v1/auth/login`.

- **Production (2026-11-30, release #13, `main` `2484420`):**
  - `curl -I https://distrilu-portal.vercel.app/entrar` returned the CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`, and Vercel's `Strict-Transport-Security`;
  - an `/assets/*` logo returned `Cache-Control: public, max-age=31536000, immutable`;
  - in Chrome, `/entrar` loaded the new logo with no CSP violation in the console. Firefox was not available for a manual check; the guard test covers the SVG rule.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-11-30-vercel-security-headers/proposal.md)
- [Design](../../openspec/changes/archive/2026-11-30-vercel-security-headers/design.md)
- [Tasks](../../openspec/changes/archive/2026-11-30-vercel-security-headers/tasks.md)
- Specifications: Not applicable (`skip_specs: true`; no spec-level behavior changes).
- [ADR-0005: Host the portal on Vercel with a strict content security policy](../adr/0005-portal-hosting-on-vercel.md)

## Usage

- After the release reaches `main`, check `curl -I https://distrilu-portal.vercel.app/entrar` for the headers, and open the sign-in page with the browser console open.
- When the API is deployed:
  - add its origin to `connect-src`, for example `connect-src 'self' https://<api-host>`;
  - set `VITE_API_URL` in Vercel;
  - release both together.

## Implementation notes

- Vercel applies every matching header rule, so `/assets/*` receives both the security headers and the cache rule.
- `img-src` allows `data:` because Vite inlines small imported SVGs. A `data:` image cannot run script.
- Vercel already sends `Strict-Transport-Security` on `*.vercel.app`, so `vercel.json` does not repeat it. A custom domain needs it checked again.
