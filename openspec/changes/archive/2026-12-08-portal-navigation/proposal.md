## Why

S2-27 makes the portal look like the prototype approved by Antonio. The first pass used the boards only as a reference for spacing and hierarchy, and the result differs from them in the shell, the sign-in page, the headings, the tables and the statuses. Antonio decided on 2026-12-07 that the screens have to reproduce the boards.

## What Changes

- Reproduce the approved web boards on the existing portal screens, in both themes. What a board shows and the portal has no data or behavior for stays out: the new dashboard, the customers at risk, the counters in the menu, the person's first name, and the list of users.
- Replace the shell: a header that stays in view with the brand and the ERP status, and a menu that collapses on desktop and holds the destinations in a fixed order per role, the theme choice and the account with `Sair`. **BREAKING** for tests and habits: the e-mail and `Sair` leave the header.
- Let each person choose the light theme, the dark theme or the system's, remembered in the browser.
- Word the ERP status as `ERP sincronizado hoje às HH:MM` or `ERP sincronizado em dd/mm às HH:MM`.
- Rebuild the sign-in page as the board shows it: always dark, with the headline, the form under `Entrar` and a decorative animated scene.
- Use the board's headings, cards, filter panels, tables, statuses, sample notices and return links across the portal, including the screens and states without a board of their own.
- Change the customer list's caption, the return link of the customer record, and the seller's overdue list, which becomes expandable.
- Keep the motion restrained and the feedback visible with reduced motion.

In scope: web presentation, the two browser preferences and the texts above. Out of scope: the native app, permissions, addresses, requests, business rules, data, integrations and the backend, and the prototype's "Ver como", "Esqueceu a senha?" and demonstration footers, which Antonio excluded.

## Capabilities

### New Capabilities

### Modified Capabilities

- `portal-navigation`: The header, the order of the menu, the collapsible menu, the theme choice, the account in the menu, screens that reproduce the boards, and motion that respects user preferences.
- `auth`: The content and appearance of the sign-in page, where the signed-in user's e-mail appears, and perceptible sign-in feedback with reduced motion.
- `erp-sync-status`: The text of the last successful synchronization, the narrow header, and the synchronization page's heading and table of runs.
- `customer-lookup`: The list's caption, the return link, the sample shortcuts and the browser preferences allowed in local storage.
- `orders`: The heading, columns and emphasis of the order list, when its filters can be cleared, and the finance queue as one card per waiting order.
- `document-triage`: The upload area, the table of earlier triages and the cards of a result.
- `contracts`: The heading with the reference date, the count per situation and the rows that need attention.
- `history-load`: The heading with the time of the latest load, the cards per file and the affected lines in the shared table.
- `sales-dashboard`: The seller's overdue customers as expandable entries.

## Impact

- Code: web route views, the shell, shared UI and styles, and the automated checks that cover them.
- Business: the portal matches what DistriLux approved, and the roles keep their permissions and actions.
- Security and privacy: local storage, empty until now, holds two preferences (`distrilux.menu` and `distrilux.theme`) with no user or business data. The session token stays in session storage. The content security policy does not change.
- API contract and dependencies: none.
