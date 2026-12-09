# portal-navigation Specification

## Purpose

Define the portal layout, the menu and landing page of each role, which roles may open each route, and the pages shown for addresses outside the role or unknown to the portal.

## Requirements

### Requirement: Customer records share customer-list authorization

The portal SHALL expose `/clientes/:code` within the protected portal for SELLER, MANAGER and FINANCE using the same permission as `/clientes`, without a new menu entry. The existing `Clientes` menu link SHALL remain current on a record. An empty record code at `/clientes/` SHALL resolve to the list.

#### Scenario: Permitted record routes

- **WHEN** SELLER, MANAGER or FINANCE opens a permitted customer record URL
- **THEN** the record renders inside the portal layout with the company name as the page heading and `Clientes` marked as the current menu page

#### Scenario: ADMIN cannot query customers

- **WHEN** ADMIN opens `/clientes` or `/clientes/C0001`
- **THEN** `Você não tem acesso a esta página` appears and no customer request is made

#### Scenario: Visitor must sign in

- **WHEN** a visitor without a token opens either customer route
- **THEN** the portal replaces the route with `/entrar` without requesting customers

#### Scenario: Trailing slash is the list

- **WHEN** an authorized user opens `/clientes/`
- **THEN** the customer list appears without requesting an empty record code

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

### Requirement: Known addresses outside the active role show a no-access page

For a known destination outside the active role's menu, the portal SHALL retain the layout and role menu and SHALL show `Você não tem acesso a esta página`, `O seu perfil não tem acesso a este endereço.`, and an `Ir para a página inicial` link to the role's landing page. The destination heading SHALL be absent.

#### Scenario: A seller opens the dashboard address

- **WHEN** a signed-in seller types `/painel` in the address bar
- **THEN** the no-access page appears with the seller menu and a link to `/clientes`, and the heading `Painel` is absent.

#### Scenario: A seller opens an admin address

- **WHEN** a seller opens `/usuarios`
- **THEN** the no-access page appears with the seller menu and a link to `/clientes`.

#### Scenario: An admin opens the orders address

- **WHEN** an admin opens `/pedidos`
- **THEN** the no-access page appears with the admin menu and a link to `/usuarios`.

#### Scenario: A finance user or admin opens the at-risk customers address

- **WHEN** a finance user or admin opens `/clientes-em-risco`
- **THEN** the no-access page appears with that role's menu and a link to its landing page.

#### Scenario: A manager, finance user, or admin opens the seller's overdue customers address

- **WHEN** a signed-in manager, finance user, or admin types `/clientes-em-atraso` in the address bar
- **THEN** the no-access page appears with that role's menu and a link to its landing page, the heading `Clientes em atraso` is absent, and no overdue-customers request is sent.

### Requirement: Unknown addresses show a Portuguese not-found page

The portal SHALL show a not-found page in Portuguese for unknown addresses.

#### Scenario: A user enters an unknown address

- **WHEN** a user navigates to `/qualquer-coisa`
- **THEN** the portal displays the heading `Página não encontrada`.

#### Scenario: The not-found page is legible in both color schemes

- **WHEN** a user whose system uses the light or the dark color scheme navigates to an unknown address
- **THEN** the not-found page passes the WCAG 2.1 A and AA checks, including color contrast.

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

### Requirement: Triage results share the triage page authorization

The portal SHALL expose `/triagem/:id` within the protected portal for SELLER and MANAGER using the same permission as `/triagem`, without a new menu entry. The existing `Triagem` menu link SHALL remain current on a result. `/triagem` SHALL show the triage page content rather than a title only.

#### Scenario: Permitted result route

- **WHEN** a SELLER or MANAGER opens `/triagem/{id}`
- **THEN** the result page renders inside the portal layout with the heading `Resultado da triagem` and `Triagem` marked as the current menu page

#### Scenario: Other roles cannot read triages

- **WHEN** a FINANCE or ADMIN user opens `/triagem/{id}`
- **THEN** `Você não tem acesso a esta página` appears and no triage request is made

#### Scenario: Visitor must sign in

- **WHEN** a visitor without a token opens `/triagem/{id}`
- **THEN** the portal replaces the route with `/entrar` without requesting any triage

### Requirement: The finance queue address is closed to sellers and admins

The portal SHALL open `/fila-do-financeiro` only for FINANCE and MANAGER. For SELLER and ADMIN it SHALL show the no-access page with the role's menu and a link to its landing page, and no request to the finance queue SHALL be sent. A visitor without a session SHALL go to sign-in.

#### Scenario: T15 A seller or admin opens the finance queue address

- **WHEN** a signed-in seller or admin types `/fila-do-financeiro` in the address bar
- **THEN** the no-access page appears with that role's menu, the queue heading is absent and no finance-queue request is sent

#### Scenario: T15 A visitor opens the finance queue address

- **WHEN** a visitor without a session opens `/fila-do-financeiro`
- **THEN** the sign-in page opens

#### Scenario: T15 A manager or finance user opens the finance queue address

- **WHEN** a manager or finance user opens `/fila-do-financeiro`
- **THEN** the finance queue page opens inside the role's layout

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

### Requirement: Menu entries count the work waiting behind them

In the menu, `Clientes em atraso` SHALL show, for a seller, how many customers of their own portfolio are overdue, and `Fila do financeiro` SHALL show, for finance and the manager, how many orders wait for a decision. Each count SHALL come from the same request and cached answer as its page: `GET /api/v1/sales-dashboard/overdue-customers` for the seller and `GET /api/v1/finance-queue` for finance and the manager. No other role SHALL request them for the menu, and no other entry SHALL show a count: risk and contracts counts are out of scope. The menu shows no sample-data notice, so a count SHALL come only from a source in `api` mode; with sample data the entry SHALL show no number. The menu MAY keep the queue's count for half a minute before asking again. A count SHALL appear only after its answer arrived and only when it is above zero; while loading, after a failure, or with zero, the entry SHALL show no number, never `0`. The entry's accessible name SHALL include the count in words, in parentheses after the label, as `Clientes em atraso (2 clientes)` or `Fila do financeiro (1 pedido aguardando)`, and the visible number SHALL not be read twice.

#### Scenario: A seller with overdue customers

- **WHEN** a seller signs in with the API and their portfolio has two overdue customers
- **THEN** the menu link is named `Clientes em atraso (2 clientes)` and shows `2`, and no finance queue request is sent.

#### Scenario: Finance with waiting orders

- **WHEN** a finance user signs in with the API and three orders wait
- **THEN** the menu link is named `Fila do financeiro (3 pedidos aguardando)` and shows `3`, and the menu sends no overdue request.

#### Scenario: Nothing to count yet

- **WHEN** the count request is still loading, fails, or answers an empty list, or the source uses sample data
- **THEN** the entry is named only `Clientes em atraso` or `Fila do financeiro` and shows no number.

#### Scenario: An admin has no counts

- **WHEN** an admin signs in
- **THEN** the menu sends neither request and shows no number.

### Requirement: Error reports carry no response content

When the portal reports an unexpected error to the browser console, the report SHALL contain only the error's name, a fixed message for every error but a plain `Error`, the kind the portal raises, whose message is kept, the HTTP status when there is one, a short problem code taken from the response when it is a plain identifier, and the context given by the portal. It MUST NOT contain the response body, a message provided by the API, the request address, headers, or the session token.

#### Scenario: A route fails with an API error

- **WHEN** a route fails with an API error whose response body carries a customer's name and a message
- **THEN** the console report has the name `ApiError`, a fixed message, the status and the problem code, and neither the name, the API's message, the address nor the body.

#### Scenario: A thrown value that is not an error

- **WHEN** a route fails with a value that is not an error object
- **THEN** the report says only that a non-error value was thrown, without the value.

#### Scenario: A validation error

- **WHEN** a value fails validation and the error's message quotes it
- **THEN** the report has the name `ZodError` and a fixed message, without the value.
