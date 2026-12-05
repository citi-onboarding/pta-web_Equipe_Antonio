---
change_id: migrate-distrilux-identity
date: 2026-11-30
status: in-progress
owners: [Bruno Rodrigues]
tags: [design, accessibility]
related_adrs: [ADR-0007]
openspec_change: openspec/changes/archive/2026-12-05-migrate-distrilux-identity/
---

# S1-I02 DistriLux web identity

## Objective

Apply the approved DistriLux v2 identity across the existing portal while preserving its routes, role access and product behavior.

## Change made

Replaced the starter palette with theme-aware semantic tokens, self-hosted Saira and Barlow, and the approved logo and favicon. Updated shared controls, the shell, login and existing screens. The default public application name and Docker build argument are now `DistriLux`. The browser suite checks contrast tokens for search and sign-out, system theme and width changes on a rendered page, signed-out redirects, and the router error boundary. The source guard checks both standard palette utilities and literal colors.

## Resulting behavior

- The portal follows the operating system's light or dark color scheme.
- Shared surfaces use the DistriLux colors, typography and logo; status chips combine semantic colors, glyphs and labels.
- Existing routes retain their role-based access, including signed-out and denied states.
- The portal remains usable at phone and desktop widths; no manual theme selector or animated login scene is introduced.

## Impact

The shared visual contract affects all portal features. Font packages are bundled locally; no external font service is required. The default `VITE_APP_NAME` and Docker build argument changed, while an explicit build value continues to override the default. No API contract, session behavior or business rules were changed. No other service is affected.

The ADR evaluation identified a cross-feature visual contract and new shared font dependencies, with a durable choice between system-only theme handling and persisted overrides. ADR-0007 records these trade-offs. The Gate 2 typography, spacing and control-coverage corrections use the same approved tokens and do not introduce a new architectural decision.

## Validations executed

- `pnpm format:check` (Node 22.23.5, cached pnpm 12.5.1): `All matched files use Prettier code style!`
- `pnpm install --frozen-lockfile`: passed with Vitest and its coverage provider at 4.1.11.
- `VITEST_MAX_WORKERS=2 pnpm verify`: 60 test files and 719 tests passed. All 10 OpenSpec items passed strict validation and all skill checks passed. This command ran outside the sandbox because the tooling test invokes `git ls-files` and receives `EPERM` inside the sandbox.
- `pnpm build`: 272 modules transformed and the production build completed. Vite reported that the minified JavaScript chunk exceeds 500 kB.
- `VITEST_MAX_WORKERS=2 pnpm test:coverage`: 719 tests passed. Coverage was 98.44% for lines, 98.01% for statements, 94.84% for branches, and 97.66% for functions.
- `pnpm test:e2e --shard=1/2` and `pnpm test:e2e --shard=2/2`: 87 and 54 tests passed, respectively, including axe, computed Saira title checks, and captures at 390 px and 1280 px in both schemes. The Playwright web server used a temporary pnpm shim and ran outside the sandbox to bind port 4173.
- Focused Red run, `pnpm exec vitest run src/shared/ui/visual-tokens.test.tsx src/app/routes/distrilux-typography.test.tsx src/app/routes/route-error-page.test.tsx src/app/session/session-boundary.test.tsx`: 7 assertion failures and 10 passes before the production changes.
- Focused Green and Refactor runs with the same command: 4 test files and 17 tests passed.
- Second Red run, `pnpm exec vitest run src/shared/ui/visual-tokens.test.tsx tests/architecture/distrilux-token-usage.test.ts`: 2 assertion failures and 22 passes, proving the missing Card title role and unapproved production spacing.
- Second Green and Refactor runs with the same command: 2 test files and 24 tests passed.
- `pnpm typecheck`: passed as part of `verify`, `build` and the Playwright web server build.
- `openspec validate --all --strict --no-interactive`: 10 passed as part of `verify`, including this change and the S1-19 specifications consolidated under `openspec/specs/`.
- Named color guard regression, `pnpm exec vitest run tests/architecture/distrilux-token-usage.test.ts`: 8 assertion failures and 16 passes before the detector update, then 24 passes. The guard checks CSS declarations, inline styles, SVG paint attributes, and arbitrary Tailwind color values.
- Final focused tests: 8 unit assertions failed before the fixes and 51 tests passed afterwards. The new browser cases reproduced the search placeholder failure, and the full E2E run passed after the fix.
- Visual review: inspected customer record screenshots at 390 px and 1280 px in both system schemes after integration. Playwright generated 106 screenshots, including 64 [route-matrix captures](screenshots/migrate-distrilux-identity/).
- Review fixes (Windows, Node 24.12.0, pnpm 12.5.1): before the fixes, the two path-based guard tests failed on Windows, and 8 new unit assertions and 3 new browser cases failed. Afterwards `pnpm format:check`, `pnpm verify` and `pnpm test:coverage` passed with 729 tests (98.57% line coverage) and `pnpm build` passed with the same chunk size warning. `pnpm test:e2e` ran 144 cases: 143 passed and one new case failed because it did not type a search term; after correcting the case, it passed on its own together with both sign-in placement cases.
- Favicon: rendered with the `vercel.json` response headers in Chromium, the background computed to `rgb(10, 79, 214)` and the symbol to `rgb(255, 255, 255)`. Firefox was not checked. The route-matrix captures in this directory predate the review fixes.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-migrate-distrilux-identity/proposal.md), [design](../../openspec/changes/archive/2026-12-05-migrate-distrilux-identity/design.md), and [tasks](../../openspec/changes/archive/2026-12-05-migrate-distrilux-identity/tasks.md).
- Delta specifications: Not applicable; the change declares `skip_specs` because it preserves existing business requirements.
- [ADR-0007](../adr/0007-distrilux-web-identity-and-system-theme.md): shared identity tokens, typography and system theme.

## Usage

The browser uses the operating system color scheme. `VITE_APP_NAME` can still be supplied at build time to override the default document title.

## Implementation notes

The Playwright web server requires pnpm on `PATH` and a local Chromium installation. The branch incorporates `develop` at `45bc5ee`, including the squash merge and archive of S1-19. The integration retains the shipped customer lookup behavior and applies the DistriLux styles to the consolidated routes and components.
