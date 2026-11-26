## Context

The existing React Router setup has a root page and a wildcard route. S1-02 introduces navigation that S1-04, S1-07, and S1-14 can reuse. The approved role matrix and destination addresses are recorded in the navigation spec.

## Goals / Non-Goals

**Goals:** Keep layout, role-to-menu mapping, and landing behavior in the app composition layer. Use the existing router and test stack.

**Non-Goals:** Sign out, production authentication, data fetching, and order filtering are outside this change.

## Decisions

1. Keep the role-to-label and destination mapping, including landing addresses, in `src/app/navigation.ts`. A separate mapping per screen was considered. Reusing one definition keeps the settings consistent for later tasks.
2. Compose the shared shell in `src/app/layouts/app-layout.tsx` and register placeholder pages from `src/app/routes/` under it in `src/app/router.tsx`. Alternative: render a copy of the shell per route. Nested routes allow every page to reuse one shell. Keep reusable UI primitives, such as a general-purpose drawer, under `src/shared/ui/`.
3. Use the same `/pedidos` address for SELLER, MANAGER, and FINANCE. Separate addresses were considered. The shared address keeps the agreed total of ten destinations and allows a title based on the current role. When order data is implemented, sellers will see only their own orders while managers and finance users can see all sellers' orders.
4. Supply a known user and role to exercise the layout and landing behavior with test fixtures. Adding an authentication flow for S1-02 would extend the scope and duplicate work planned for the following tasks.

5. Give the shared drawer an optional media query for automatic dismissal. The portal layout passes `(min-width: 48rem)`, aligned with its Tailwind desktop layout. The dialog remains modal on mobile to preserve native focus and Escape handling. A resize listener was considered; the media query reports only the breakpoint transition.
6. Run preview-profile browser tests against a dedicated Vite development server. The production Playwright project continues to check that the selector is absent. A unit test with a mocked reload would not verify tab storage across real navigation.

7. Dismiss the drawer when a backdrop click reaches the dialog. Keep its padding inside a full-height inner container so interior clicks remain inside. A bounding-box check would duplicate the layout geometry.
8. Resolve menu visibility and direct route presentation from the same navigation map. For known destinations outside the role, show a no-access page within the portal layout. A 404 would conflate missing and restricted addresses, and a silent redirect would hide the reason. Leaving the destination visible would defer the handling to each feature. This decision controls frontend presentation. The API remains responsible for enforcing data authorization.

## Risks / Trade-offs

- PRD section 10.1 lists Clientes em risco for managers and for sellers limited to their own portfolio, and US-028 gives sellers their at-risk customers. Section 4.2 lists the at-risk view only under the manager, so the team confirmed the seller access with the DistriLux CEO at the kickoff on 2026-11-25. Both roles use the existing address and placeholder. When the page loads real data, the API must limit sellers to their own customer portfolio.
- A filtered menu can be confused with data authorization. Keep UI behavior and backend access controls distinct when later tasks integrate authentication and data.
- The viewport query must match the layout breakpoint. A browser test widens the viewport with the drawer open and verifies that the desktop menu is usable.

## Migration Plan

No data migration is required. Apply the change to the web application through the S1-02 pull request against `develop`. If rollback is needed after merging, revert that change through the team's Git workflow.
