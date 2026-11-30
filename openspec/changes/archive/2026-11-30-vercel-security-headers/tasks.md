## 1. SDD

- [x] 1.1 Bound the demand: the manager asked for a secure Vercel deploy of the portal on 2026-11-30. There is no DocuData task; the manager asked to work without one.
- [x] 1.2 Write the proposal and design, and declare `skip_specs: true` because no spec-level behavior changes.
- [x] 1.3 Record the Vercel hosting decision in `docs/adr/0005-portal-hosting-on-vercel.md`.
- [x] 1.4 Run `openspec validate vercel-security-headers --strict` and review the artifacts with the manager. `Change 'vercel-security-headers' is valid`.

## 2. Red

- [x] 2.1 The developer writes the delivery guard test `tests/delivery/vercel.test.ts`. It checks:
  - the SPA rewrite;
  - the CSP directives, with no wildcard, `'unsafe-inline'`, or `'unsafe-eval'`;
  - `connect-src` limited to `'self'` and exact `https://` origins;
  - the browser hardening headers;
  - the cache rules for `/assets/` and `/health.json`;
  - no inline script in `index.html`.
- [x] 2.2 Run the guard test and record the failure against the current `vercel.json`. `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  5 failed | 3 passed (8)`: the headers and cache rules are missing.

## 3. Green

- [x] 3.1 Add the `headers` section to `vercel.json`: the `/(.*)` security rule, the `/assets/(.*)` cache rule, and the `/health.json` cache rule.
- [x] 3.2 Run the guard test and record that it passes. `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  8 passed (8)`.

## 4. Refactor

- [x] 4.1 Review `vercel.json` and the guard test for clarity without changing behavior, and keep the test green. No structural change was needed: `vercel.json` holds three short rules, and each test covers one property through two small helpers. `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  8 passed (8)`.

## 5. Consolidation

- [x] 5.1 Serve the production build with the `vercel.json` headers and open `/entrar` in a browser. Confirm that the page renders with no CSP violation in the console. The change is not user-visible, so no color-scheme review applies.
  - A local Node server applied the `vercel.json` headers and rewrite to `dist`, and `/entrar` was opened in Chrome.
  - The page, its stylesheet, and its logo loaded with no CSP violation, and `/painel` redirected to `/entrar`.
  - A sign-in attempt against the default `http://localhost:3001` produced exactly one violation, `connect-src http://localhost:3001/api/v1/auth/login`. The form showed "Não foi possível entrar agora. Tente novamente em instantes."
- [x] 5.2 Document the Vercel delivery and the API go-live rule in the README, in a new "Delivery on Vercel" section.
- [x] 5.3 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, and `pnpm build`, and record the results in `docs/changes/vercel-security-headers.md`. All passed: 400 tests and 97.26% statement coverage.
- [x] 5.4 Write `docs/changes/vercel-security-headers.md` from `docs/templates/change.md`, linking ADR-0005, and add ADR-0005 to the ADR index.
- [x] 5.5 Review the branch against the repository rules and prepare the pull request to `develop`. The pull request is not archived: the archive waits for the manager's confirmation after the merge.

## 6. Review fix: SVG inline styles

- [x] 6.1 Red: add "keeps the SVG assets free of inline styles" to `tests/delivery/vercel.test.ts`. `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  1 failed | 8 passed (9)`: both logos carry `style` attributes.
- [x] 6.2 Green: replace each `style="fill: var(--dl-…, #hex)"` in `src/shared/assets/brand/distrilux-logo.svg` and `distrilux-logo-escuro.svg` with `fill="#hex"` (and `fill-rule="evenodd"` on the symbol). `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  9 passed (9)`.
- [x] 6.3 Run the gates again and update `docs/changes/vercel-security-headers.md`.
