## 1. SDD

- [x] 1.1 Bound the demand: on 2026-11-30 the manager asked to connect the published portal to the API. There is no DocuData task; the manager asked to work without one.
- [x] 1.2 Write the proposal and declare `skip_specs: true`. No design document: ADR-0005 already records the decision.
- [x] 1.3 Run `openspec validate vercel-api-origin --strict`. `Change 'vercel-api-origin' is valid`.

## 2. Red

- [x] 2.1 The developer writes the test: `connect-src` is exactly `'self'` and `https://distrilux-production.up.railway.app`.
- [x] 2.2 Run the guard test and record the failure against the current `vercel.json`. `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  1 failed | 8 passed (9)`: `connect-src` holds only `'self'`.

## 3. Green

- [x] 3.1 Add the API origin to `connect-src` in `vercel.json`.
- [x] 3.2 Run the guard test and record that it passes. `pnpm exec vitest run tests/delivery/vercel.test.ts` — `Tests  9 passed (9)`.

## 4. Refactor

- [x] 4.1 Review `vercel.json` and the guard test for clarity without changing behavior, and keep the test green. No structural change was needed. `Tests  9 passed (9)`.

## 5. Consolidation

- [x] 5.1 Serve the production build, made with the production `VITE_API_URL`, with the `vercel.json` headers. Confirm in a browser that a request to the API raises no CSP violation. The change is not user-visible, so no color-scheme review applies.
- [x] 5.2 Update the "Delivery on Vercel" section of the README.
- [x] 5.3 Run `pnpm format:check`, `pnpm verify` (includes typecheck), `pnpm test:coverage`, and `pnpm build`. All passed: 401 tests, 97.84% line coverage.
- [x] 5.4 Write `docs/changes/vercel-api-origin.md` from `docs/templates/change.md`, linking ADR-0005.
- [x] 5.5 Review the branch against the repository rules and prepare the pull request to `develop`. The archive waits for the manager's confirmation.
