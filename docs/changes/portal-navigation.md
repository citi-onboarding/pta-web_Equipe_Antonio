---
change_id: portal-navigation
date: 2026-12-07
status: in-progress
owners: [Alam Menezes, AntonioNetoG]
tags: [S2-27, Front-09, web]
related_adrs: [ADR-0007, ADR-0012]
openspec_change: openspec/changes/archive/2026-12-08-portal-navigation/
---

# S2-27 Visual refinement of the web portal

## Objective

Make the portal look like the prototype that DistriLux approved, across its four roles and in both themes. The approved web boards are the target for each existing screen. A board element that needs data or behavior the portal does not have yet stays out.

## Change made

- Replaced the shell with the prototype's frame: a header that stays in view with the brand and the ERP status, and a menu that collapses on desktop. The menu holds the destinations in a fixed order per role, the theme choice and the account with `Sair`. Below 48 rem the drawer shows the same content.
- Added the prototype's tokens, the dotted background with two glows, and a stored theme choice (light, dark or the system's). The choice and the menu state are the only values in local storage (`distrilux.theme` and `distrilux.menu`). See [ADR-0012](../adr/0012-stored-theme-choice-and-sign-in-scene.md).
- Rebuilt the sign-in page as the board shows it: always dark, with the headline, the form under `Entrar`, a `Mostrar senha` control and a decorative animated scene with a pause button.
- Added shared pieces in `src/shared/ui` (page heading with overline and subtitle, card, status chip with icon and label, data table, filter panel, sample notice, return link and section heading) and rebuilt each screen with them: orders, customers, customer record, triage, contracts, the seller's overdue customers, the finance queue, history load, synchronization and users. Screens without a board (order detail, no-access, not-found and route error pages) use the same pieces.
- Motion stays in CSS and runs only with no preference for reduced motion. Screens, list items, the menu panel and the drawer fade in. Table rows glow on hover, and the credit and queue bars grow from the left. Buttons show an inset outline while pressed. The loading indicator turns, and the sign-in scene moves until paused.

## Resulting behavior

- The same routes, actions, permissions and requests are available for each role. Navigation selection and keyboard focus remain visible in both themes.
- The ERP status reads `ERP sincronizado hoje às HH:MM` or `ERP sincronizado em dd/mm às HH:MM`, and turns at midnight in Recife.
- The menu starts collapsed on desktop and remembers when a person opens it. The manager keeps `Fila do financeiro` as the last destination, although the manager's board leaves it out.
- The menu shows the account's e-mail where the prototype shows a first name, because the API returns only the id, e-mail and role.
- The customer record keeps the customer's name as its level-1 heading, and the triage result keeps `Resultado da triagem`.
- The seller's overdue customers become expandable entries. The finance queue shows one card per waiting order.
- The screen entry restarts when the address changes and does not rerun for polling, filters or other updates on the same screen.
- With reduced motion, every effect stops. The pending, selected and focus cues, the final state of each screen and the bars remain visible without animation.
- The dashboard and the customers at risk keep their existing content inside the new shell. Their boards depend on data and behavior that come in later changes, as do the menu counters.

## Impact

The work is confined to the web presentation, two browser preferences and the texts listed in the [proposal](../../openspec/changes/archive/2026-12-08-portal-navigation/proposal.md). Business rules, permissions, addresses, requests, integrations and the backend are unchanged. The session token stays in session storage, and the content security policy does not change. Deploy or revert using the normal web build. A rollback leaves the two preferences in the browser, unread and harmless.

ADR evaluation: [ADR-0012](../adr/0012-stored-theme-choice-and-sign-in-scene.md) records the stored theme choice, which overrides the system theme of [ADR-0007](../adr/0007-distrilux-web-identity-and-system-theme.md), and the sign-in scene.

## Validations executed

pnpm 12.5.1 and Node.js 24.12.0. Integration base: `develop` at `54be26a`. Run on 2026-12-08 on the sources of the last code commit, `cfa40aa`.

| Command                                                                                          | Observed result                                                                                                |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`                                                                              | All matched files use Prettier code style.                                                                     |
| `pnpm verify`                                                                                    | Typecheck, lint, 1,979 tests in 127 files, strict OpenSpec validation (10 items), and the skills check passed. |
| `pnpm build`                                                                                     | Typecheck and Vite build passed. Vite reported the existing warning for a chunk above 500 kB.                  |
| `pnpm test:coverage`                                                                             | 1,979 tests passed; statements 97.98%, branches 95.11%, functions 98.72%, lines 98.62%.                        |
| `pnpm test:e2e`                                                                                  | 283 passed (6.9 min), Chromium, one worker: the whole suite.                                                   |
| `pnpm test:e2e e2e/distrilux-identity.spec.ts`                                                   | 114 passed (2.5 min). The matrix covers each role's screens at 390 px and 1280 px in light and dark, with axe. |
| `pnpm test:e2e e2e/portal-shell.spec.ts e2e/portal-motion.spec.ts e2e/navigation-drawer.spec.ts` | 25 passed (18.7 s), including the entry restart on a route change and both motion preferences.                 |
| `pnpm test:e2e e2e/sign-in.spec.ts`                                                              | 27 passed (26.6 s).                                                                                            |

The build with every `VITE_*_SOURCE` set to `example` was served with the `vercel.json` headers, changing only the API origin in `connect-src` to the local one the browser mocks answered. Chromium visited every screen of each role in light and dark (62 visits), the sign-in page with and without reduced motion, and a draft order opened from a customer record, opening the menu and the first disclosure on each page. It recorded no `securitypolicyviolation` event, no CSP message in the console and no page error.

The screens were compared with the approved boards at 1536 px and 390 px, in light and dark, using the repository's example data. The differences that remain are deliberate and listed in the pull request.

| Visual comparison             | Before                                                                   | After                                                                   |
| ----------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Dashboard, 1280 px, light     | [Capture](screenshots/portal-navigation/dashboard-1280-light-before.png) | [Capture](screenshots/portal-navigation/dashboard-1280-light-after.png) |
| Customer search, 390 px, dark | [Capture](screenshots/portal-navigation/customers-390-dark-before.png)   | [Capture](screenshots/portal-navigation/customers-390-dark-after.png)   |
| Sign-in, 390 px, light        | [Capture](screenshots/portal-navigation/sign-in-390-light-before.png)    | [Capture](screenshots/portal-navigation/sign-in-390-light-after.png)    |

## Related artifacts

- [OpenSpec proposal](../../openspec/changes/archive/2026-12-08-portal-navigation/proposal.md)
- [Design and reference mapping](../../openspec/changes/archive/2026-12-08-portal-navigation/design.md)
- [Portal presentation requirements](../../openspec/changes/archive/2026-12-08-portal-navigation/specs/portal-navigation/spec.md)
- [Auth requirements](../../openspec/changes/archive/2026-12-08-portal-navigation/specs/auth/spec.md)
- [Tasks and Red, Green, and Refactor evidence](../../openspec/changes/archive/2026-12-08-portal-navigation/tasks.md)
- [ADR-0012 Stored theme choice and sign-in scene](../adr/0012-stored-theme-choice-and-sign-in-scene.md)

## Usage

Open the web portal with the existing role. Choose the theme in the menu, or keep the system's. Use the operating system preference to request reduced motion. On the sign-in page, the pause button stops the scene.

## Implementation notes

When a board and the citi-distrilux-design skill disagree, the board wins. The known conflicts are more than one primary button on a screen, the blue outline of neutral statuses, a glow outside the logo, and a soft shadow under cards in the light theme. AA contrast, visible focus and reduced motion do not yield.

The first pass used the boards only as a reference and animated a decorative edge at screen entry. The second pass replaced that edge with a short fade. No fade keeps a fill, so a finished screen does not stay in its own stacking context. The browser tests wait for the finite entry animations before running axe or clicking, and do not wait for the infinite loading indicator.

Antonio authorized the archive and the squash merge on 2026-12-08: the OpenSpec change is archived as `2026-12-08-portal-navigation`, its deltas are in the main specs, and ADR-0012 is accepted. Pull request #45 has green CI. The DocuData approval stays with Antonio.
