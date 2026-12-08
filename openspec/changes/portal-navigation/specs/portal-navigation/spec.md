## MODIFIED Requirements

### Requirement: Portal layout provides shared navigation

The portal SHALL display a header with the brand and the ERP synchronization status, a menu, and a content area for the selected page. At 48 rem (768 px at the default browser font size) or wider, the header SHALL stay at the top of the viewport while the page scrolls, and SHALL NOT cover the control or link that receives keyboard focus. The menu SHALL hold, below the destinations of the role, the theme choice and the account of the signed-in user: the initial of the e-mail, the e-mail, and the name of the role as `Vendas`, `Gerência`, `Financeiro` or `Administração`. Activating the account SHALL reveal the `Sair` control and report itself as expanded; activating it again SHALL hide the control. The e-mail and `Sair` SHALL NOT appear in the header.

#### Scenario: A user opens a portal page

- **WHEN** a signed-in user whose menu is open opens a portal destination available to their role
- **THEN** the portal displays the header, the menu with the user's e-mail and role name, and the destination heading in the content area
- **AND** the header shows neither the e-mail nor `Sair`

#### Scenario: The account reveals Sair

- **WHEN** a signed-in user activates their account in the menu with the pointer or the keyboard
- **THEN** the account reports itself as expanded and the `Sair` control appears beside it and is the next keyboard stop
- **AND** activating the account again hides `Sair`

#### Scenario: The header stays in view

- **WHEN** a user scrolls a page taller than the viewport at desktop width
- **THEN** the header stays at the top of the viewport
- **AND** returning to a customer list whose opened customer would be covered by the header scrolls to that customer

### Requirement: The menu and landing page depend on the user's role

The portal SHALL display exactly the menu entries for the active role, in the order below, and SHALL open the corresponding landing page when the user visits the portal root.

| Role    | Menu entries                                                                         | Landing page |
| ------- | ------------------------------------------------------------------------------------ | ------------ |
| SELLER  | Clientes, Meus pedidos, Triagem, Clientes em risco, Clientes em atraso               | Clientes     |
| MANAGER | Painel, Pedidos, Clientes, Clientes em risco, Triagem, Contratos, Fila do financeiro | Painel       |
| FINANCE | Clientes, Pedidos, Painel, Fila do financeiro                                        | Painel       |
| ADMIN   | Usuários, Carga do histórico, Sincronização                                          | Usuários     |

#### Scenario: A seller enters the portal

- **WHEN** a seller visits the portal root
- **THEN** the Clientes page opens and the menu contains only Clientes, Meus pedidos, Triagem, Clientes em risco, and Clientes em atraso, in this order.

#### Scenario: A manager enters the portal

- **WHEN** a manager visits the portal root
- **THEN** the Painel page opens and the menu contains only Painel, Pedidos, Clientes, Clientes em risco, Triagem, Contratos, and Fila do financeiro, in this order.

#### Scenario: A finance user enters the portal

- **WHEN** a finance user visits the portal root
- **THEN** the Painel page opens and the menu contains only Clientes, Pedidos, Painel, and Fila do financeiro, in this order.

#### Scenario: An admin enters the portal

- **WHEN** an admin visits the portal root
- **THEN** the Usuários page opens and the menu contains only Usuários, Carga do histórico, and Sincronização, in this order.

#### Scenario: A seller opens the overdue customers entry

- **WHEN** a seller selects Clientes em atraso in the menu
- **THEN** the address is `/clientes-em-atraso` and the heading Clientes em atraso appears inside the seller layout.

### Requirement: Mobile navigation opens in a drawer

At a viewport width of 390 px the portal SHALL provide a menu control that opens the navigation drawer, which holds the same destinations, theme choice and account as the desktop menu. If the drawer is open when the viewport reaches 48 rem (768 px at the default browser font size) or wider, the drawer SHALL close and the desktop menu SHALL accept input in the state the user left it, open or collapsed. Clicking the backdrop SHALL close the drawer and return focus to the menu control. Clicking its heading or empty interior space SHALL leave it open.

#### Scenario: A user opens the mobile drawer

- **WHEN** a user activates the menu control at a viewport width of 390 px
- **THEN** the drawer opens and displays the menu entries for that user's role, the theme choice, and the account that reveals `Sair`.

#### Scenario: The viewport widens while the drawer is open

- **WHEN** a user whose desktop menu is open opens the drawer at 390 px and widens the viewport to 1280 px
- **THEN** the drawer closes and selecting a destination in the desktop menu opens that destination.

#### Scenario: A user clicks outside the mobile drawer

- **WHEN** the drawer is open and the user clicks the backdrop
- **THEN** the drawer closes and focus returns to the menu control.

#### Scenario: A user clicks inside the mobile drawer

- **WHEN** the drawer is open and the user clicks its heading or empty interior space
- **THEN** the drawer stays open.

### Requirement: Destinations without content yet display placeholder titles

The portal SHALL provide the following addresses whose page content consists of a title. `/contratos` is no longer a title-only destination: it shows the contracts list (capability `contracts`) and stays MANAGER-only. `/sincronizacao` is not one either: it runs and lists the ERP synchronizations (capability `erp-sync-status`). `/fila-do-financeiro` is not one either: it shows the finance queue (capability `orders`) for FINANCE and MANAGER. `/usuarios` SHALL also show `Administração · acessos` above its title and `Quem pode entrar no portal e com qual perfil.` below it, and nothing else, since the API has no list of users yet.

| Address              | Page title        |
| -------------------- | ----------------- |
| `/clientes-em-risco` | Clientes em risco |
| `/usuarios`          | Usuários          |

The orders address SHALL keep its role-dependent menu label and title.

#### Scenario: A user selects a menu destination

- **WHEN** a user selects a destination shown in their menu
- **THEN** the browser opens the corresponding address and its title appears inside the portal layout.

#### Scenario: A seller opens orders from the menu

- **WHEN** a seller selects Meus pedidos
- **THEN** the address is `/pedidos` and the title is Meus pedidos.

#### Scenario: A seller or manager opens the at-risk customers address

- **WHEN** a seller or manager opens `/clientes-em-risco` directly
- **THEN** the portal displays the Clientes em risco heading inside the role's layout.

#### Scenario: A manager or finance user opens orders from the menu

- **WHEN** a manager or finance user selects Pedidos
- **THEN** the address is `/pedidos` and the title is Pedidos.

#### Scenario: A manager opens Contratos from the menu

- **WHEN** a manager selects Contratos
- **THEN** the address is `/contratos`, the title is Contratos, and the page shows more than the title.

#### Scenario: An administrator opens Usuários

- **WHEN** an administrator opens `/usuarios`
- **THEN** the page shows `Administração · acessos`, the title Usuários and `Quem pode entrar no portal e com qual perfil.`, with no list, table or sample users

## ADDED Requirements

### Requirement: Portal views share a responsive visual hierarchy

The portal SHALL present headings, actions, content groups and statuses in a consistent visual order across role-specific screens, including existing views without a dedicated reference board.

#### Scenario: A user views the portal at desktop and phone widths

- **WHEN** a permitted user opens a portal screen in either color scheme at a desktop or phone width
- **THEN** the main heading, controls and content SHALL remain legible and reachable in a coherent layout
- **AND** the page SHALL fit the viewport with local scrolling allowed for two-dimensional information
- **AND** the available navigation and actions SHALL remain those of the existing role and flow

### Requirement: Portal motion respects the user preference

The portal SHALL use brief visual effects to signal screen entry, loading or interaction where appropriate, with stationary alternatives for reduced motion.

#### Scenario: Motion is permitted

- **WHEN** a portal screen opens, content is pending, or a user interacts with a control or a list item and reduced motion is not requested
- **THEN** applicable transitions SHALL briefly indicate the change without blocking interaction
- **AND** pending, selected and keyboard focus states SHALL be discernible

#### Scenario: Reduced motion is requested

- **WHEN** the same views and states appear with reduced motion requested
- **THEN** entry, loading, control and list motion SHALL be suppressed
- **AND** pending, selected and keyboard focus states SHALL remain discernible without motion

### Requirement: The desktop menu collapses

At 48 rem (768 px at the default browser font size) or wider, the portal SHALL start with the menu collapsed to one control and SHALL give the freed width to the content. Activating the control SHALL open the menu beside the content, moving the content instead of covering it, and activating it again SHALL collapse the menu. The control SHALL keep one accessible name, SHALL report whether the menu is expanded, and SHALL keep keyboard focus. While collapsed, the destinations, the theme choice and the account SHALL be neither visible nor reachable by keyboard or assistive technology. The portal SHALL remember the state in this browser across pages, reloads and sign-ins, and SHALL work with the menu collapsed at first when the browser blocks storage. The preference SHALL hold no user or business data.

#### Scenario: The menu starts collapsed

- **WHEN** a signed-in user opens the portal for the first time in a browser at 1280 px
- **THEN** only the menu control is shown, reported as collapsed, and no destination can be reached with the Tab key

#### Scenario: A user opens and collapses the menu

- **WHEN** the user activates the menu control and then activates it again
- **THEN** the first activation shows the destinations of the role beside the content, without horizontal scrolling, and reports the control as expanded
- **AND** the second hides them again, with the focus still on the control

#### Scenario: The state is remembered

- **WHEN** a user opens the menu, goes to another destination and reloads the page
- **THEN** the menu is still open

#### Scenario: The browser blocks storage

- **WHEN** the browser refuses access to local storage
- **THEN** the portal opens with the menu collapsed, and the control still opens and collapses it

### Requirement: A user chooses the portal theme

The portal SHALL follow the color scheme of the operating system until the user chooses a theme in the menu. The choices SHALL be the system's, light and dark, each with an accessible name and its selected state. A choice SHALL apply at once to the whole portal, including the color of the browser's interface, SHALL win over the operating system, and SHALL be remembered in this browser across reloads and sign-ins. An unknown stored value SHALL count as no choice. When the browser blocks storage, the choice SHALL still apply until the page is reloaded. The preference SHALL hold no user or business data.

#### Scenario: Dark chosen on a light system

- **WHEN** the operating system uses the light scheme and the user chooses the dark theme
- **THEN** the portal turns dark at once, the dark choice is reported as selected, and the portal is still dark after a reload, without showing the light theme first

#### Scenario: Back to the system

- **WHEN** a user who chose a theme chooses the system's again
- **THEN** the portal follows the operating system, including when its scheme changes while the page is open

#### Scenario: An unknown stored value

- **WHEN** the stored choice is not one of the portal's themes
- **THEN** the portal follows the operating system

#### Scenario: The choice without storage

- **WHEN** the browser refuses access to local storage and the user chooses a theme
- **THEN** the theme applies to the open page and no error is shown

### Requirement: Portal screens reproduce the approved prototype

Each portal screen SHALL reproduce its approved prototype board in both themes: an overline, the page title and a subtitle, and the board's grouping of cards, filters, tables and statuses. An element of a board that depends on data the portal does not receive, or on behavior it does not have yet, SHALL be absent rather than filled with invented data, and no permission, address, request or business rule SHALL change because of a board. A board element that fails WCAG 2.1 AA contrast, hides keyboard focus, or moves when reduced motion is requested SHALL be adjusted until it passes. Screens without a board SHALL use the same headings, cards, tables and statuses.

#### Scenario: A screen follows its board

- **WHEN** a permitted user opens, at 1536 px in either theme, a screen other than the dashboard and the customers at risk, whose boards depend on behavior the portal does not have yet
- **THEN** the overline, title and subtitle of its board appear, followed by the board's groups in the board's order

#### Scenario: A screen without a board uses the shared pieces

- **WHEN** a user opens the order detail, the no-access page, the not-found page or the route error page
- **THEN** its title and explanation appear in the shared page heading, with `Erro 404` above the not-found title, and the order detail goes back to its list through the shared `Voltar para` link

#### Scenario: Missing data is not invented

- **WHEN** a board shows a value that the portal does not receive, such as the user's first name
- **THEN** the screen omits it or shows the closest received value, such as the e-mail, and never a made-up one

#### Scenario: Statuses keep an icon and a label

- **WHEN** any status is shown
- **THEN** it has an icon and a text label, and no two kinds of status differ by color alone

#### Scenario: Screens remain accessible

- **WHEN** an automated accessibility check runs on the screens of every role at 390 px and 1280 px in both themes
- **THEN** it reports no WCAG 2.1 A or AA violation, also with the decorative background images removed so that text contrast can be measured
