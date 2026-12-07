## Context

The approved desktop export contains twenty role-based boards. The app export contains eight narrow-layout examples. The portal already has v2 themes, role-based navigation, and working versions of the corresponding flows. See proposal.md for scope.

## Goals / Non-Goals

**Goals:** Give each existing web route a consistent visual hierarchy, and use short motion to communicate a transition or interaction without delaying it.

**Non-Goals:** Preserve the current route components' data, guards, filters, controls, form semantics and state ownership. Keep the layouts adaptable rather than importing prototype markup or hard-coding board dimensions.

## Decisions

1. Refine the existing shell and reuse PageHeading, Card, Button, NavigationLink, Drawer, Logo, and StatusChip. Replace incidental screen-local spacing where it conflicts with the shared rhythm. Independent implementations for each role would duplicate the same layout and risk visual drift.
2. Use the existing surface, surface-alt, surface-raised, ink, ink-muted, line, line-forte, azul, on-azul and paired status tokens, plus the Saira and Barlow families and the existing radius scale. Use the brand spacing and duration scale. Keep screen-specific layouts in the owning route or feature.
3. Treat the boards as a reference for grouping, prominence and density. Retain the live portal's available content, access model, and actions. Use the desktop reference for the rail, main canvas and relative priority of panels, and the app reference for stacking, touch spacing and the drawer.
4. Keep motion presentation-only. Use short CSS entry and interaction effects and a visible pending label or marker. Apply movement only with no preference for reduced motion. Provide the final state and maintain static pending, focus and selected cues in reduced-motion mode. A runtime animation library would add unnecessary state and dependencies.

| Approved web boards                                   | Existing portal presentation                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Entrar                                                | Sign-in page, brand stage, form hierarchy and submit feedback                                            |
| Gerente and Financeiro Painel                         | Dashboard heading, tabs, figures, and chart panels                                                       |
| Gerente and Vendedor Clientes em risco                | Existing title-only presentation with the shared heading and shell                                       |
| Gerente Ficha                                         | Customer heading, credit, receivables and action group                                                   |
| Gerente, Vendedor and Financeiro Clientes             | Customer search and results                                                                              |
| Gerente and Financeiro Pedidos, Vendedor Meus pedidos | Orders filters, list, and status hierarchy                                                               |
| Gerente and Vendedor Triagem                          | Upload control, history, and results presentation                                                        |
| Gerente Contratos                                     | Contract list, dates, and status hierarchy                                                               |
| Vendedor Clientes em atraso                           | Overdue totals and customer list                                                                         |
| Financeiro Fila do financeiro                         | Queue, status, and decision surfaces                                                                     |
| Admin Usuários, Carga do histórico and Sincronização  | Shared heading for the title-only Users view, and existing controls for history load and synchronization |

Order detail and editing, triage results, session feedback, and exceptional pages use the same heading, surface and feedback patterns. A prototype-only action or detail is excluded unless its web behavior already exists.

## Risks / Trade-offs

- At narrow widths, preserve all existing actions and data. Keep genuinely two-dimensional tables in their own scroll region and avoid document-wide overflow.
- Confirm focus and interaction feedback in both themes, including when no animation runs.
- Avoid rerunning entry effects for polling, filtering keystrokes or other updates within the same view. Avoid hiding or translating focus targets during interaction.

## Migration Plan

Deploy and roll back with the normal web build. No data migration or configuration change is needed. Evaluate the existing ADRs at consolidation and record whether there is any new architectural decision.
