## Context

The approved desktop export contains twenty role-based boards, and captures of the live prototype record sizes and colors. The portal already has the v2 themes, role-based navigation and working versions of the corresponding flows. See proposal.md for the scope and [ADR-0012](../../../docs/adr/0012-stored-theme-choice-and-sign-in-scene.md) for the theme choice and the sign-in scene.

## Goals / Non-Goals

**Goals:** Reproduce the boards from a small set of shared pieces, so that each screen only arranges its own data.

**Non-Goals:** The route components' data, guards, filters, form semantics and state ownership do not change. Prototype markup is not imported, and the boards' sample values never reach the portal.

## Decisions

1. **The boards are the target.** Reproduce the screens of the approved prototype; only what depends on missing data or behavior stays out. This replaces the first pass, which treated the boards as a reference for grouping, prominence and density and kept the original shell. When a board and the citi-distrilux-design skill disagree, the board wins, as the skill itself says about the person's word. The known conflicts are more than one primary button on a screen, the blue outline of neutral statuses, a glow outside the logo, and a soft shadow under cards in the light theme. Three things do not yield: AA contrast, visible focus and reduced motion.
2. **Shared pieces first.** PageHeading, Card, Button, StatusChip, NavigationLink and Drawer change, and DataTable, FilterPanel, SampleNotice, BackLink and SectionHeading are new, all in `src/shared/ui`. Screen-specific layouts stay in the owning route or feature. Restyling each screen on its own would repeat the same classes and drift.
3. **Tokens.** Besides surface, surface-alt, surface-raised, ink, ink-muted, line, line-forte, azul, on-azul, energia and the paired status colors, the theme gains `fundo` (page base), `brilho` and `ponto` (background glow and dots), `tabela-cabecalho`, `item-atual`, `energia-halo`, `palco`, `citi` and the scene colors of the skill. `surface-raised` turns white in the light theme, so that cards stand out from the tinted page. Measures outside the spacing scale become classes in `globals.css`. The decorative classes live in `@layer components`, so that utilities win over them.
4. **Background on the shell, not on the body.** Dots and two radial glows are painted by one class on the shell and on the sign-in page. The body keeps the plain surface color, which error and loading pages rely on. Axe cannot judge text over a gradient, so browser tests repeat the check with background images removed.
5. **Theme choice.** A `data-theme` attribute on the root element overrides the system's color scheme, and the same attribute on a subtree makes it dark. The choice is applied before the first render, from an external module, because the content security policy forbids inline scripts. See ADR-0012.
6. **Menu preference.** The shell stores `open` or `closed` under `distrilux.menu`. Collapsed is the default, as in the prototype. The collapsed content has the `hidden` attribute, so it leaves the tab order without extra code. Below 48 rem the native dialog drawer shows the same content, and the preference does not apply.
7. **Menu order per role.** The order differs between roles, so it becomes a list per role. The permissions stay in the navigation record, and the menu still filters by them. `Fila do financeiro`, absent from the manager's board, stays last because the manager uses it.
8. **Account.** The API returns only the id, e-mail and role, so the menu shows the e-mail where the prototype shows a first name.
9. **Headings kept by the specs.** The customer record keeps the customer's name as its level-1 heading and the triage result keeps `Resultado da triagem`, although the boards repeat the section title above them.
10. **Motion stays in CSS.** Movement applies only with no preference for reduced motion. The final state and the pending, focus and selected cues are always visible. A runtime animation library would add state and a dependency.

| Approved web boards                                   | Portal presentation                                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Entrar                                                | Sign-in page with headline, form and scene                                                              |
| Gerente and Financeiro Painel                         | Existing dashboard inside the new shell, with the shared pieces                                         |
| Gerente and Vendedor Clientes em risco                | Existing title-only presentation inside the new shell                                                   |
| Gerente Ficha, Vendedor Ficha                         | Customer heading, credit with its bar, receivables and action group                                     |
| Gerente, Vendedor and Financeiro Clientes             | Search card and grid of results                                                                         |
| Gerente and Financeiro Pedidos, Vendedor Meus pedidos | Filter panel and orders in the shared table                                                             |
| Gerente and Vendedor Triagem                          | Upload area, history in the shared table, result cards                                                  |
| Gerente Contratos                                     | Counts per situation and contracts in the shared table                                                  |
| Vendedor Clientes em atraso                           | Expandable customers                                                                                    |
| Financeiro Fila do financeiro                         | One card per waiting order                                                                              |
| Admin Usuários, Carga do histórico and Sincronização  | Heading only for users, one card per loaded file, and the synchronization card with the shared run list |

Order detail and editing, triage results, session feedback and exceptional pages have no board and use the same headings, cards and statuses.

## Risks / Trade-offs

- [The sticky header can cover a focused element] → `scroll-padding-top` on the page, and the customer list discounts the header before deciding that a customer is in view.
- [Two browser preferences weaken the privacy tests that required empty storage] → the tests that render the shell require exactly the two preference keys and no other.
- [The two dark blocks of the theme can drift] → a test compares them.
- [The stored theme is read after the stylesheet, so a light flash could appear] → the module that applies it runs before the first render, and the page has nothing painted until then besides the body.
- At narrow widths, all existing actions and data remain, and genuinely two-dimensional tables keep their own scroll region.
- Entry effects do not rerun for polling, filtering keystrokes or other updates within the same view.

## Migration Plan

Deploy and roll back with the normal web build. No data migration or configuration change is needed. A rollback leaves the two preferences in the browser, unread and harmless.
