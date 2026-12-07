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

The portal SHALL display a menu, a header with the signed-in user's e-mail and a `Sair` control, and a content area for the selected page.

#### Scenario: A user opens a portal page

- **WHEN** a signed-in user opens a portal destination available to their role
- **THEN** the portal displays the menu, the user's e-mail, the `Sair` control, and the destination heading in the content area.

### Requirement: The menu and landing page depend on the user's role

The portal SHALL display exactly the menu entries for the active role and SHALL open the corresponding landing page when the user visits the portal root.

| Role    | Menu entries                                                                         | Landing page |
| ------- | ------------------------------------------------------------------------------------ | ------------ |
| SELLER  | Clientes, Meus pedidos, Triagem, Clientes em risco, Clientes em atraso               | Clientes     |
| MANAGER | Clientes, Pedidos, Triagem, Painel, Clientes em risco, Contratos, Fila do financeiro | Painel       |
| FINANCE | Clientes, Pedidos, Painel, Fila do financeiro                                        | Painel       |
| ADMIN   | Usuários, Carga do histórico, Sincronização                                          | Usuários     |

#### Scenario: A seller enters the portal

- **WHEN** a seller visits the portal root
- **THEN** the Clientes page opens and the menu contains only Clientes, Meus pedidos, Triagem, Clientes em risco, and Clientes em atraso.

#### Scenario: A manager enters the portal

- **WHEN** a manager visits the portal root
- **THEN** the Painel page opens and the menu contains only Clientes, Pedidos, Triagem, Painel, Clientes em risco, Contratos, and Fila do financeiro.

#### Scenario: A finance user enters the portal

- **WHEN** a finance user visits the portal root
- **THEN** the Painel page opens and the menu contains only Clientes, Pedidos, Painel, and Fila do financeiro.

#### Scenario: An admin enters the portal

- **WHEN** an admin visits the portal root
- **THEN** the Usuários page opens and the menu contains only Usuários, Carga do histórico, and Sincronização.

#### Scenario: A seller opens the overdue customers entry

- **WHEN** a seller selects Clientes em atraso in the menu
- **THEN** the address is `/clientes-em-atraso` and the heading Clientes em atraso appears inside the seller layout.

### Requirement: Mobile navigation opens in a drawer

At a viewport width of 390 px the portal SHALL provide a menu control that opens the navigation drawer. If the drawer is open when the viewport reaches 48 rem (768 px at the default browser font size) or wider, the drawer SHALL close and the desktop navigation SHALL accept input. Clicking the backdrop SHALL close the drawer and return focus to the menu control. Clicking its heading or empty interior space SHALL leave it open.

#### Scenario: A user opens the mobile drawer

- **WHEN** a user activates the menu control at a viewport width of 390 px
- **THEN** the drawer opens and displays the menu entries for that user's role.

#### Scenario: The viewport widens while the drawer is open

- **WHEN** a user opens the drawer at 390 px and widens the viewport to 1280 px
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

The portal SHALL provide the following addresses whose page content consists of a title. `/contratos` is no longer a title-only destination: it shows the contracts list (capability `contracts`) and stays MANAGER-only. `/sincronizacao` is not one either: it runs and lists the ERP synchronizations (capability `erp-sync-status`). `/fila-do-financeiro` is not one either: it shows the finance queue (capability `orders`) for FINANCE and MANAGER.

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
