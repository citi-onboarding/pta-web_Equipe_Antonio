---
change_id: add-portal-navigation
date: 2026-11-24
status: in-progress
owners: []
tags: [portal, navigation]
related_adrs: []
openspec_change: openspec/changes/add-portal-navigation/
---

# S1-02 Portal layout

## Objective

Give each DistriLux portal role a common layout, a menu with the approved destinations, and a predictable starting page.

## Change made

The app reads destinations, labels, role visibility, and landing URLs from `src/app/navigation.ts`. React Router renders the ten placeholder pages in a shared layout. A native dialog provides the mobile drawer, and the existing not-found route uses Portuguese copy.

## Resulting behavior

- Sellers start at Clientes. Managers and finance users start at Painel. Admins start at Usuários.
- Clientes em risco is listed in the Manager menu. The other menus follow the approved role matrix.
- All three order-facing roles use `/pedidos`. Sellers see Meus pedidos. Managers and finance users see Pedidos.
- At 390 px the menu opens in a drawer. A selection or Escape dismisses it.
- An unknown address displays Página não encontrada and a link back to the portal root.

## Impact

This change replaces the default route shown at the portal root and gives later tasks one navigation definition to reuse. The ten destinations display headings. The development preview can switch profiles for the current tab. Production retains the default seller fixture, and the Sair button is disabled pending S1-07. The change creates no API endpoint, data migration, or production authentication mechanism.

## Validations executed

The commands below used the repository's installed tools with Node.js 24.22.3.

| Command                                                                                             | Result                                                                                                      |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `node ./node_modules/prettier/bin/prettier.cjs --check .`                                           | All matched files use Prettier code style.                                                                  |
| `node ./node_modules/typescript/bin/tsc --noEmit`                                                   | Exit code 0.                                                                                                |
| `node ./node_modules/eslint/bin/eslint.js .`                                                        | Exit code 0.                                                                                                |
| `node ./node_modules/vitest/vitest.mjs run --coverage`                                              | 14 test files and 74 tests passed. Configured coverage thresholds passed. Overall line coverage was 94.90%. |
| `node ./node_modules/@fission-ai/openspec/bin/openspec.js validate --all --strict --no-interactive` | 1 passed, 0 failed.                                                                                         |
| `node ./scripts/check-agent-skills.mjs`                                                             | 7 CITi and 6 OpenSpec skills verified.                                                                      |
| `node ./node_modules/vite/bin/vite.js build`                                                        | Build completed successfully.                                                                               |
| `node ./node_modules/@playwright/test/cli.js test --retries=0`                                      | 4 Chromium tests passed against a Vite preview of the build, including automated axe checks.                |

Before implementation, the new router and provider expectations failed because the portal still rendered the template home and lacked the role menu and placeholder routes. The browser Red run also confirmed that the mobile menu control was absent. The focused tests passed after implementation with 22 tests successful, and the full suite stayed green after refactoring.

## Related artifacts

- [Proposal](../../openspec/changes/add-portal-navigation/proposal.md)
- [Specification](../../openspec/changes/add-portal-navigation/specs/portal-navigation/spec.md)
- [Design](../../openspec/changes/add-portal-navigation/design.md)
- [Implementation tasks](../../openspec/changes/add-portal-navigation/tasks.md)
- ADR: Not applicable. The solution extends the existing frontend routing pattern with the navigation structure already prescribed by S1-02. It adds neither a system boundary, an API contract, a security policy, nor a dependency.

## Usage

Start the web portal and visit its root. The preview defaults to Clientes as Patrícia. Use Perfil da prévia in the development build to try another role. At a viewport width of 390 px, select Menu to see the drawer.

## Implementation notes

The approved OpenSpec records the behavior derived from the task and the user's decisions. The task owner compared the pages with the HTML prototype and confirmed the destinations. Manual verification at 390 px also confirmed that selecting Triagem closes the drawer, opens the page, and returns focus to the menu trigger.
