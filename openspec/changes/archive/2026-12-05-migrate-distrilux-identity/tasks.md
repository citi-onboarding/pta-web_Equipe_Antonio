## 1. SDD

- [x] 1.1 Confirm the proposal, design decisions, approved token and asset references, and the unchanged route/role/API constraints before implementation.
- [x] 1.2 Map every current route and shared UI surface to the appropriate token, type role, logo treatment, and existing role fixture.

## 2. Red

- [x] 2.1 Write the source guard tests for Tailwind default palette utilities and literal colors, including the approved token and brand asset exceptions; run them and record the failing result.
- [x] 2.2 Add failing unit coverage for shared component semantic tokens, status icon-plus-label presentation, typography roles, and logo accessibility.
- [x] 2.3 Add failing Playwright + axe coverage for existing route and role fixtures at 390 px and 1280 px in system light and dark schemes, including overflow and screenshots.
- [x] 2.4 Add regression tests for missed Saira title roles and semantic token styling on form fields, the navigation drawer, and active navigation links.

## 3. Green

- [x] 3.1 Replace starter global styles with the approved DistriLux v2 semantic tokens and system color scheme values; load only the approved self-hosted Saira and Barlow weights and document metadata.
- [x] 3.2 Implement the shared logo from the approved checked-in asset and migrate shared buttons, cards, fields, status chips, drawer, navigation links, and page headings to semantic tokens.
- [x] 3.3 Migrate the app shell, sign-in and every existing route/feature surface to the approved color, typography, radius and spacing roles without altering behavior.
- [x] 3.4 Make the authored source guard, shared component tests, and route/theme/viewport Playwright + axe tests pass; capture the required screenshots.
- [x] 3.5 Apply the approved display type role to every missed route and customer result title without changing copy or behavior.

## 4. Refactor

- [x] 4.1 Remove duplicated or inconsistent styling while preserving the tested semantic token mapping and existing behavior.
- [x] 4.2 Review DistriLux identity and interface quality in light and dark schemes at phone and desktop widths; correct any token, contrast, layout, focus, icon or copy issues.
- [x] 4.3 Re-review the corrected titles and shared field, drawer, and navigation states against the design skill.

## 5. Consolidation

- [x] 5.1 Run the narrow relevant tests, then `format:check`, `verify`, `test:coverage`, `build`, and `test:e2e`; retain actual outputs and mark unavailable evidence `Não verificado`.
- [x] 5.2 Run `openspec validate --strict` and confirm all existing routes, role access, login, session, API, content and status behavior remain intact.
- [x] 5.3 Prepare the change summary and evaluate the cross-feature design decision for an ADR using the repository templates and workflow.
- [x] 5.4 Commit the completed change on `feat/s1-i02-identidade-distrilux`; obtain gate 2 against the exact final SHA, then prepare a PR to `develop` that names the S1-19 dependency and includes both gate verdicts and verification evidence. Done: gate 2 `approved-by-user` on the pre-integration SHA `9e37851` (2026-11-30), verification on the integration commit `f3c0e33`; PR #23 merged into `develop` as `a18ab9e` (2026-12-01). Archived on Antonio's decision of 2026-12-05 (release readiness PR).

## 6. Review fixes (PR #23)

- [x] 6.1 Red: cover public SVG inline styles, sign-in card placement, leftover boilerplate border and opacity classes, outline classes with no effect, hover on an unavailable button and the unreachable-server actions.
- [x] 6.2 Green: make the token guard pass on Windows, move favicon colors to presentation attributes, center the sign-in card, finish the token migration of the remaining surfaces and links, and drop hover styles from unavailable buttons.
- [x] 6.3 Remove the outline utilities overridden by the global focus rule, the unused logo SVG files and the unrouted boilerplate home page.
