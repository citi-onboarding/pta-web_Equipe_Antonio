---
change_id: migrate-distrilux-identity
date: 2026-11-30
status: in-progress
owners: [Bruno Rodrigues]
tags: [design, accessibility]
related_adrs: [ADR-0006]
openspec_change: openspec/changes/migrate-distrilux-identity/
---

# S1-I02 DistriLux web identity

## Objective

Apply the approved DistriLux v2 identity across the existing portal while preserving its routes, role access and product behavior.

## Change made

Replaced the starter palette with theme-aware semantic tokens, self-hosted Saira and Barlow, and the approved logo and favicon. Updated shared controls, the shell, login and existing screens, and added source, component and browser coverage. The default public application name and Docker build argument are now `DistriLux`.

## Resulting behavior

- The portal follows the operating system's light or dark color scheme.
- Shared surfaces use the DistriLux colors, typography and logo; status chips combine semantic colors, glyphs and labels.
- Existing routes retain their role-based access, including signed-out and denied states.
- The portal remains usable at phone and desktop widths; no manual theme selector or animated login scene is introduced.

## Impact

The shared visual contract affects all portal features. Font packages are bundled locally; no external font service is required. The default `VITE_APP_NAME` and Docker build argument changed, while an explicit build value continues to override the default. No API contract, session behavior or business rules were changed. No other service is affected.

The ADR evaluation identified a cross-feature visual contract and new shared font dependencies, with a durable choice between system-only theme handling and persisted overrides. ADR-0006 records these trade-offs.

## Validations executed

- `pnpm format:check`: `All matched files use Prettier code style!`
- `VITEST_MAX_WORKERS=2 pnpm verify`: 57 test files and 672 tests passed; 8 OpenSpec changes passed strict validation; skills checks passed.
- `pnpm build`: 272 modules transformed; Vite production build completed.
- `VITEST_MAX_WORKERS=2 pnpm test:coverage`: 672 tests passed; lines 98.15%, statements 97.72%, branches 94.62%, functions 97.31%.
- `pnpm test:e2e`: 135 tests passed, including axe and captures for 390 px and 1280 px in both schemes.
- `pnpm typecheck`: passed as part of `verify`, `build` and the Playwright web server build.
- `openspec validate --all --strict --no-interactive`: 8 passed as part of `verify`, including this change.
- Visual inspection: dashboard captures at both widths and both system color schemes.

## Related artifacts

- [Proposal](../../openspec/changes/migrate-distrilux-identity/proposal.md), [design](../../openspec/changes/migrate-distrilux-identity/design.md), and [tasks](../../openspec/changes/migrate-distrilux-identity/tasks.md).
- Delta specifications: Not applicable; the change declares `skip_specs` because it preserves existing business requirements.
- [ADR-0006](../adr/0006-distrilux-web-identity-and-system-theme.md): shared identity tokens, typography and system theme.

## Usage

The browser uses the operating system color scheme. `VITE_APP_NAME` can still be supplied at build time to override the default document title.

## Implementation notes

The Playwright web server requires pnpm on `PATH` and a local Chromium installation. Screenshots are generated in Playwright's test output directory; they must be attached to the PR before review.
