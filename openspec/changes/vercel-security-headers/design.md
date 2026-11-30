## Context

See [proposal.md](proposal.md) for the motivation.

- The portal is a static Vite build. `index.html` loads one module script by `src`, and the production build emits CSS files under `/assets/`. No code injects `<style>` elements or inline HTML.
- Images are imported SVG files. Vite may inline small ones as `data:` URIs. The design-skill copies of the logos (`.agents/skills/citi-distrilux-design/assets/`) keep their CSS variables for inline use in mockups; a copy into `src/` must convert them.
- The portal uses system fonts and calls no third-party origin. Its only remote calls go to `VITE_API_URL`, which is unset until the API is deployed.
- Vercel reads response headers from the `headers` array of `vercel.json`. Every matching rule applies, so the `/(.*)` rule and a path-specific cache rule both reach `/assets/*`.
- Vercel already sends `Strict-Transport-Security` on `*.vercel.app` domains.

## Goals / Non-Goals

**Goals:**

- Ship one policy file, `vercel.json`, whose security properties are enforced by a test that runs in CI.

**Non-Goals:**

- Nonce- or hash-based CSP. The portal has no inline script to allow.
- Reporting CSP violations to an endpoint.
- Changing `nginx.conf`. Container delivery is not in use and keeps its own rules.

## Decisions

- **`script-src 'self'` with no inline exception.** The build has no inline script. A test keeps `index.html` free of inline scripts so the policy stays valid.
  - Rejected: `'unsafe-inline'` "just in case". It would undo most of the protection for a session token stored in `sessionStorage`.
- **`style-src 'self'`.** The production build emits stylesheet files. React `style` props go through the CSSOM, which `style-src` does not block.
  - Rejected: `'unsafe-inline'` for styles. Nothing needs it today. If a future library injects `<style>` tags, that change adds a hash or nonce on purpose.
- **SVG assets use presentation attributes, not `style`.** Firefox applies `style-src` to an SVG shown through `<img>`, so a `style` attribute inside the file is dropped and the shapes fall back to black (Mozilla bug 1410730). The two logos under `src/shared/assets/brand/` used `style="fill: var(--dl-…, #hex)"`. They now use `fill="#hex"` with the same fallback colors. An image-loaded SVG cannot read the page's CSS variables, so the rendering does not change. A test keeps every SVG under `src/` free of `style` attributes and `<style>` elements.
  - Rejected: `style-src-attr 'unsafe-inline'`. It would weaken the policy for every page to keep a theming hook that `<img>` never uses.
- **`img-src 'self' data:`.** This covers Vite's inlined SVGs. `data:` in `img-src` cannot run script.
- **`connect-src` lists exact `https://` origins.** Today the list is `'self'` only.
  - When the API gets its address, the same release adds that origin and sets `VITE_API_URL`.
  - Rejected: `https://*.up.railway.app`. It would let an injected script send the token to any Railway app.
- **`frame-ancestors 'none'` plus `X-Frame-Options: DENY`.** This blocks clickjacking. The header covers browsers that ignore `frame-ancestors`.
- **`Cross-Origin-Opener-Policy: same-origin`.** The portal opens no cross-origin popups, so isolating the browsing context costs nothing.
- **Cache rules mirror `nginx.conf`.** Hashed assets are immutable for a year. `/health.json` is `no-store`, so a delivery check never reads a cached copy.
- **A guard test reads `vercel.json` instead of a deployed URL.** The policy is checked on every pull request, before Vercel builds `main`.
  - Rejected: checking the live site only. Previews are disabled ("Only build production"), so a broken policy would first show up in production.
- **ADR-0005 records the Vercel hosting.** Hosting is a new infrastructure provider and differs from `pta-back` ADR-0005, which planned the portal on Railway.

## Risks / Trade-offs

- **The API origin is missing from `connect-src` when `VITE_API_URL` is set** → Every API call fails, and sign-in shows the "unavailable" error at once. The README and ADR-0005 make adding the origin part of the API go-live steps.
- **A new dependency injects inline styles or scripts** → The browser blocks it and logs a CSP violation in the console. The change that adds such a dependency updates the policy and the guard test.
- **`vercel.json` headers do not apply to the Docker image** → Container delivery is not in use. If it returns, `nginx.conf` needs the same headers.

## Migration Plan

1. Merge into `develop`, then release `develop` → `main`. Vercel builds `main` and applies the headers.
2. Check the live site:
   - `curl -I https://distrilu-portal.vercel.app/entrar` shows the headers;
   - the sign-in page loads with no CSP violation in the console.
3. Rollback: promote the previous production deployment in Vercel ("Instant Rollback"), then revert the commit through a pull request.
