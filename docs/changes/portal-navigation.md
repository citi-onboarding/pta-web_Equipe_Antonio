---
change_id: portal-navigation
date: 2026-12-07
status: in-progress
owners: [Alam Menezes]
tags: [S2-27, Front-09, web]
related_adrs: [ADR-0007]
openspec_change: openspec/changes/portal-navigation/
---

# S2-27 Visual refinement of the web portal

## Objective

Make the portal easier to scan and operate across its four roles. Use the approved web boards for desktop hierarchy and the app boards for narrow-layout detail.

## Change made

- Refined the header, sidebar, drawer, titles, surfaces, sign-in form, search and filter panels, tabs, and operational lists using the existing DistriLux identity.
- Applied the same presentation to existing detail, editor, access, and error views. The [board mapping](../../openspec/changes/portal-navigation/design.md) records the connections.
- Used the brand's 200 ms duration for brief entry and press feedback. The effects leave layout, text contrast, focus and pointer targets stable. Loading text and its stationary indicator remain visible with reduced motion.

## Resulting behavior

- The same routes, actions, and information are available for each role. Navigation selection and keyboard focus remain visible in both themes.
- Layouts stack at phone widths and group related information at wider widths. Two-dimensional content retains its local scroll area.
- Sign-in shows and exposes the pending state while a request is in progress. With reduced motion, the label, indicator and press feedback remain visible without animation.
- Customers at risk and Users use the shared visual hierarchy for their existing title-only views.

## Impact

The work is confined to the existing web views, styles, and their verification. The business rules, permissions, route contracts, API data sources, integrations and backend continue to be provided by their existing implementations. Deploy or revert using the normal web build.

ADR evaluation: no new ADR is needed. This is a reversible presentation change under [ADR-0007](../adr/0007-distrilux-web-identity-and-system-theme.md). The change adds no architectural boundary, external dependency, data contract or infrastructure decision.

## Validations executed

Node.js 22.15.0 and pnpm 12.5.1. Integration base: `develop` at `54be26a`.

| Command                                                            | Observed result                                                                                                   |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`                                                | All matched files use Prettier code style.                                                                        |
| `pnpm verify`                                                      | Typecheck, lint, 1,845 tests in 113 files, strict OpenSpec validation (10 items), and the skills check passed.    |
| `pnpm build`                                                       | Typecheck and Vite build passed. Vite built in 932 ms and reported the existing warning for a chunk above 500 kB. |
| `pnpm test:coverage`                                               | 1,845 tests passed. 97.57% statements, 95.05% branches, 98.23% functions, and 98.26% lines.                       |
| `pnpm test:e2e`                                                    | 248 passed (5.0 min).                                                                                             |
| Focused Playwright after the final customer-record grid adjustment | 9 passed (29.0 s). The scenarios covered the grid, contrast, and scroll restoration in Chromium.                  |

The full Playwright run used the immediately preceding bundle, before the grid was expressed as three standard columns with a two-column span. The focused run rebuilt the final sources and covered the affected customer routes. The browser matrix tested the portal at 390 px and 1280 px in light and dark themes and explicitly checked the reduced-motion preference.

| Visual comparison             | Before                                                                   | After                                                                   |
| ----------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Dashboard, 1280 px, light     | [Capture](screenshots/portal-navigation/dashboard-1280-light-before.png) | [Capture](screenshots/portal-navigation/dashboard-1280-light-after.png) |
| Customer search, 390 px, dark | [Capture](screenshots/portal-navigation/customers-390-dark-before.png)   | [Capture](screenshots/portal-navigation/customers-390-dark-after.png)   |
| Sign-in, 390 px, light        | [Capture](screenshots/portal-navigation/sign-in-390-light-before.png)    | [Capture](screenshots/portal-navigation/sign-in-390-light-after.png)    |

## Related artifacts

- [OpenSpec proposal](../../openspec/changes/portal-navigation/proposal.md)
- [Auth requirements](../../openspec/changes/portal-navigation/specs/auth/spec.md)
- [Portal presentation requirements](../../openspec/changes/portal-navigation/specs/portal-navigation/spec.md)
- [Design and reference mapping](../../openspec/changes/portal-navigation/design.md)
- [Tasks and Red, Green, and Refactor evidence](../../openspec/changes/portal-navigation/tasks.md)

## Usage

Open the web portal with the existing role. Use the browser or operating system preferences to change the color scheme or request reduced motion.

## Implementation notes

The technical recheck passed after the separate technical reviewer reproduced contrast and pointer issues with moving controls. The final animation uses a decorative edge, with a regression test that completes the effect before releasing a click on the button's edge. The existing customer scroll-restoration test passed after the same correction.

The pull request, remote CI, operational review, merge and DocuData completion are pending.
