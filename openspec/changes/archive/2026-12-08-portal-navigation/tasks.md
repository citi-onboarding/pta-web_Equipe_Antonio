## 1. SDD

- [x] 1.1 Confirm the approved boards, existing views and presentation scope.
- [x] 1.2 Record the reference mapping and observable layout and motion requirements.
- [x] 1.3 Rewrite the proposal, design and deltas so that the screens reproduce the approved prototype, and write ADR-0012.

## 2. Red

- [x] 2.1 Add Vitest and Testing Library coverage around existing shared presentation and accessible pending, selected, and focus semantics.
- [x] 2.2 Extend Playwright and axe coverage for sign-in and representative routes of each role at phone and desktop widths in light and dark, including local table scrolling and the computed motion and feedback contract in both preference modes.
- [x] 2.3 Run focused tests and record assertion-level failures against the current implementation.
- [x] 2.4 Write failing tests for the theme choice: choice, persistence, invalid value, blocked storage, and the browser check with a light system and dark chosen, before and after a reload.
- [x] 2.5 Write failing tests for the shell: collapsed by default, opened and remembered, order per role, account with `Sair`, sticky header, drawer, ERP text and its turn at midnight in Recife.
- [x] 2.6 Write failing tests for the shared pieces: page heading, card, status icons, table, filter panel, sample notice, return link and section heading.
- [x] 2.7 Write failing tests for the sign-in page and its scene.
- [x] 2.8 Write failing tests for each screen before changing it.
- [x] 2.9 Write a failing browser test for the entry effect restarting on a route change.

## 3. Green

- [x] 3.1 Refine the shared shell, sign-in presentation, surface hierarchy, shared headings and control states using the existing v2 identity.
- [x] 3.2 Apply the reference mapping to dashboard, customer, order, document and administration views, and extend those patterns to the remaining existing routes.
- [x] 3.3 Add restrained entry, pending and interaction effects with static feedback when reduced motion is requested.
- [x] 3.4 Rerun the Red tests and record the passing output.
- [x] 3.5 Add the tokens, the background and the theme choice.
- [x] 3.6 Rebuild the shell: header, ERP status, collapsible menu, order per role, account and drawer.
- [x] 3.7 Build the shared pieces and adapt their current users.
- [x] 3.8 Rebuild the sign-in page with its scene.
- [x] 3.9 Rebuild the screens, one by one: orders, customers, customer record, triage, contracts, seller's overdue customers, finance queue, history load, synchronization, users, and the screens without a board.
- [x] 3.10 Replace the entry edge with a short fade and animate the menu, the row hover and the bars.

## 4. Refactor

- [x] 4.1 Remove duplication in the presentation layer using existing shared components where appropriate and rerun the focused tests.
- [x] 4.2 Move the decorative classes to the components layer and stop the browser matrix from losing repeated routes.
- [x] 4.3 Remove styles left without use by the new pieces and rerun the focused tests. The fade replaced the entry edge keyframes in place; every class, data attribute and keyframes rule left in `globals.css` has a user in `src/` (the `scene-*` layers and wheels are named by template), so nothing else was removed.

## 5. Consolidation

- [x] 5.1 Review the views against the boards and the DistriLux design skill on desktop and phone, light and dark, with and without reduced motion.
- [x] 5.2 Run formatting, lint, typecheck, tests, strict OpenSpec validation, coverage, build, and browser tests. Record commands and outcomes.
- [x] 5.3 Write the change summary and evaluate the need for an ADR under repository rules.
- [x] 5.4 Prepare the PR with evidence and use [task:S2-27] in commits. Record review and any corrections by a different operational team member and verify PR CI. Under the review rule of 2026-11-30, Antonio's session reviewed and corrected PR #45 (points 45.0 to 45.11, the author did not correct his own PR); CI was green on `63e3232`.
- [ ] 5.5 Record Antonio's merge. After the merge, the task author checks the checklist and moves the task to Concluída. Antonio authorized the archive and the squash merge of PR #45 on 2026-12-08; the squash commit on `develop` records it. The approval in DocuData stays with Antonio.
- [x] 5.6 Review the rebuilt shell and shared pieces against the captures with citi-distrilux-design, at desktop and phone widths, in light and dark.
- [x] 5.7 Review the sign-in page and every screen the same way, with and without reduced motion.
- [x] 5.8 Rerun formatting, lint, typecheck, tests, strict OpenSpec validation, build and browser tests, and update the change report.

The evidence below belongs to the first pass, before the proposal was rewritten.

## Red evidence

Commands run with Node.js 22.15.0 and pnpm 12.5.1 on the unchanged production implementation.

Vitest command:

    pnpm test src/app/routes/login-page.test.tsx -t 'sends one request for two submissions'

    Test Files  1 failed (1)
         Tests  1 failed | 21 skipped (22)
    Error: expect(element).toHaveAttribute("aria-busy", "true")
    Expected the element to have attribute:
      aria-busy="true"
    Received:
      null

Playwright command:

    pnpm test:e2e e2e/distrilux-identity.spec.ts e2e/sign-in.spec.ts -g 'portal entry, results and controls|keeps focus and pending state'

    Running 6 tests using 1 worker
    Error: screen entry animation
    Error: result entry animation
    Error: button interaction transition
    Error: pending feedback animation
    3 failed
    3 passed (1.4m)

The expected-motion cases failed on absent animations. All three reduced-motion controls passed, including the static sign-in label and focus checks.

## Green evidence

Commands run with Node.js 22.15.0 and pnpm 12.5.1.

    pnpm test src/app/routes/login-page.test.tsx -t 'sends one request for two submissions'

    Test Files  1 passed (1)
         Tests  1 passed | 21 skipped (22)

    pnpm test src/shared/ui src/app/routes/distrilux-typography.test.tsx src/app/routes/login-page.test.tsx

    Test Files  5 passed (5)
         Tests  66 passed (66)

    pnpm test:e2e e2e/distrilux-identity.spec.ts e2e/sign-in.spec.ts -g 'portal entry, results and controls|keeps focus and pending state'

    6 passed (18.9s)

The wider identity run returned 110 passed and 1 failed. Axe identified 2.32:1 transient contrast on the sign-out label during the system theme switch. The fix applies theme colors immediately and limits the control transition to movement on press. The failing case and the six previously green motion cases passed together:

    pnpm test:e2e e2e/distrilux-identity.spec.ts e2e/sign-in.spec.ts -g 'updates the rendered customer search|portal entry, results and controls|keeps focus and pending state'

    7 passed (19.1s)

The focused browser run included the production typecheck and build. Vite reported an existing warning for a bundle chunk larger than 500 kB.

## Refactor and consolidation evidence

The loading view reuses the stationary indicator style. The browser matrix derives its list of protected addresses from the same approved-board cases.

Technical review of the first pass: pass after recheck. Surface and control effects animated a decorative edge, kept hit targets and scroll geometry stable, and left pressed feedback visible with reduced motion. The empty finance outcome region is hidden until it contains a notice. The operational review of the PR is separate. This is historical: task 3.10 of the second pass replaced the decorative edge with a short fade.

    pnpm format:check
    All matched files use Prettier code style!

    pnpm verify
    Test Files  113 passed (113)
         Tests  1845 passed (1845)
    Totals: 10 passed, 0 failed (10 items)

    pnpm build
    ✓ built in 932ms

    pnpm test:coverage
    Test Files  113 passed (113)
         Tests  1845 passed (1845)
    All files | 97.57 | 95.05 | 98.23 | 98.26

    pnpm test:e2e
    248 passed (5.0m)

    pnpm test:e2e e2e/customer-lookup.spec.ts e2e/distrilux-identity.spec.ts --output=test-results/final-customer-detail --reporter=list -g 'returns a user|returning from a record|customer pages are accessible|MANAGER /clientes/EX-C-9001'
    9 passed (29.0s)

The full browser suite used the preceding bundle. The focused browser run rebuilt the final customer-record grid and verified the only view edited after that bundle was built. See the [change report](../../../docs/changes/portal-navigation.md) for the visual comparisons and validation details.
