---
change_id: add-portal-navigation
date: 2026-11-24
status: in-progress
owners: [AlamGuilherme]
tags: [portal, navigation]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-05-add-portal-navigation/
---

# S1-02 Portal layout

## Objective

Give each DistriLux portal role a common layout, a menu with the approved destinations, and a predictable starting page.

## Change made

The app reads destinations, labels, role visibility, and landing URLs from `src/app/navigation.ts`. React Router renders the ten placeholder pages in a shared layout. A native dialog provides the mobile drawer, and the existing not-found route uses Portuguese copy.

## Resulting behavior

- Sellers start at Clientes. Managers and finance users start at Painel. Admins start at Usuários.
- Clientes em risco is the fourth destination in the seller menu, as listed in PRD section 10.1 and US-028 and confirmed by DistriLux on 2026-11-25. Sellers and managers can open the existing address directly. Finance users and admins see the no-access page.
- All three order-facing roles use `/pedidos`. Sellers see Meus pedidos. Managers and finance users see Pedidos.
- At 390 px the menu opens in a drawer. A selection, Escape, the close button, or a backdrop click dismisses it. Widening the viewport to the desktop breakpoint also closes the modal and restores desktop navigation.
- Selecting Gerente in the local development preview opens Painel for Fernanda and survives a reload. A new independent tab starts as Patrícia.
- A known address outside the active role keeps the portal layout and displays Sem acesso a esta página, with a link to the role's starting page.
- An unknown address displays Página não encontrada and a link back to the portal root.

## Impact

This change replaces the default route shown at the portal root and gives later tasks one navigation definition to reuse. The ten destinations display headings. The development preview can switch profiles for the current tab. Production retains the default seller fixture, and the Sair button is disabled pending S1-07. The route check controls frontend presentation. The API remains responsible for data authorization. The change creates no API endpoint, data migration, or production authentication mechanism.

## Validations executed

The repository's official scripts ran with Node.js 24.22.3 and pnpm 12.5.1.

| Command              | Result                                                                                               |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm format:check`  | All matched files use Prettier code style.                                                           |
| `pnpm verify`        | TypeScript, ESLint, 78 Vitest tests across 14 files, OpenSpec, and skill checks passed.              |
| `pnpm test:coverage` | 78 tests passed. The configured thresholds passed, with 93.49% overall line coverage.                |
| `pnpm build`         | Vite production build passed.                                                                        |
| `pnpm test:e2e`      | 10 tests passed: eight in `chromium` and two in `chromium-dev-preview`. Automated axe checks passed. |

Review evidence:

- The resize regression initially failed because the dialog still reported `open === true` after widening from 390 px to 1280 px. After the fix, the desktop Triagem link accepted a click.
- Red for the second round produced four expected Vitest failures and two expected Playwright failures. The no-access message was absent and the drawer stayed open after clicking the backdrop.
- The browser tests for clicking inside the drawer and opening an independent preview tab passed before those fixes and now document the existing behavior.
- The GitHub workflow leaves browser checks to local verification. The repository's Node.js version policy is tracked separately from this PR.

Seller access follow-up:

- `pnpm test src/app/router.test.tsx` reported 4 expected failures before granting access and 30 passing tests afterward.
- `pnpm verify` and `pnpm test:coverage` passed with 83 tests across 14 files and 93.49% overall line coverage. TypeScript, ESLint, strict OpenSpec validation, and skill checks passed.
- The Vite production build and all 10 Playwright tests passed. Playwright used alternate local ports with the same test settings and covered the seller's new link and a reload at its address, with axe checks.

Dark-theme follow-up:

- Before the fix, axe reported one color-contrast violation affecting both the 404 label and the return link. Each measured 3.77:1 against the dark background, below the required 4.5:1. The light theme passed.
- After the fix, the same Chromium test passed the axe checks in both themes.
- Local verification passed with Node.js 24.22.3: 83 unit tests, 10 browser tests using alternate local ports, 93.49% line coverage, production build, and strict OpenSpec validation.
- The router tests now cover a seller typing `/painel` or `/contratos` in the address bar; `pnpm verify` passed with 85 unit tests.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-add-portal-navigation/proposal.md)
- [Specification](../../openspec/changes/archive/2026-12-05-add-portal-navigation/specs/portal-navigation/spec.md)
- [Design](../../openspec/changes/archive/2026-12-05-add-portal-navigation/design.md)
- [Implementation tasks](../../openspec/changes/archive/2026-12-05-add-portal-navigation/tasks.md)
- ADR: Not applicable. The solution extends the existing frontend routing pattern with the navigation structure already prescribed by S1-02. It adds neither a system boundary, an API contract, a security policy, nor a dependency.

## Usage

Start the web portal and visit its root. The preview defaults to Clientes as Patrícia. Use Perfil da prévia in the development build to try another role. At a viewport width of 390 px, select Menu to see the drawer. Open /usuarios as Patrícia to see the no-access page and return to Clientes using its link.

## Implementation notes

The approved OpenSpec records the behavior derived from the task and the user's decisions. The task owner compared the pages with the HTML prototype and confirmed the destinations. Manual verification at 390 px also confirmed that selecting Triagem closes the drawer, opens the page, and returns focus to the menu trigger. Clientes em risco still displays a placeholder heading. When the page loads real data, the API must restrict sellers to their own portfolios.
