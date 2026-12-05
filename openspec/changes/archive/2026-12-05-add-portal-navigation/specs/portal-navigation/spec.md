## Purpose

Give each DistriLux portal role a predictable starting page and access to its menu destinations through a consistent layout on desktop and mobile.

## ADDED Requirements

### Requirement: Portal layout provides shared navigation

The portal SHALL display a menu, a header with the current user's name and a `Sair` control, and a content area for the selected page.

#### Scenario: A user opens a portal page

- **WHEN** a user opens a portal destination available to their role
- **THEN** the portal displays the menu, the user's name, the `Sair` control, and the destination heading in the content area.

### Requirement: The menu and landing page depend on the user's role

The portal SHALL display exactly the menu entries for the active role and SHALL open the corresponding landing page when the user visits the portal root.

| Role    | Menu entries                                                     | Landing page |
| ------- | ---------------------------------------------------------------- | ------------ |
| SELLER  | Clientes, Meus pedidos, Triagem, Clientes em risco               | Clientes     |
| MANAGER | Clientes, Pedidos, Triagem, Painel, Clientes em risco, Contratos | Painel       |
| FINANCE | Clientes, Pedidos, Painel, Fila do financeiro                    | Painel       |
| ADMIN   | Usuários, Carga do histórico, Sincronização                      | Usuários     |

#### Scenario: A seller enters the portal

- **WHEN** a seller visits the portal root
- **THEN** the Clientes page opens and the menu contains only Clientes, Meus pedidos, Triagem, and Clientes em risco.

#### Scenario: A manager enters the portal

- **WHEN** a manager visits the portal root
- **THEN** the Painel page opens and the menu contains only Clientes, Pedidos, Triagem, Painel, Clientes em risco, and Contratos.

#### Scenario: A finance user enters the portal

- **WHEN** a finance user visits the portal root
- **THEN** the Painel page opens and the menu contains only Clientes, Pedidos, Painel, and Fila do financeiro.

#### Scenario: An admin enters the portal

- **WHEN** an admin visits the portal root
- **THEN** the Usuários page opens and the menu contains only Usuários, Carga do histórico, and Sincronização.

### Requirement: Ten destinations display placeholder titles

The portal SHALL provide ten distinct addresses whose page content consists of a title. The menu label and destination title for the orders address SHALL reflect the active role.

| Address               | Page title                                               |
| --------------------- | -------------------------------------------------------- |
| `/clientes`           | Clientes                                                 |
| `/pedidos`            | Meus pedidos for SELLER, Pedidos for MANAGER and FINANCE |
| `/triagem`            | Triagem                                                  |
| `/painel`             | Painel                                                   |
| `/clientes-em-risco`  | Clientes em risco                                        |
| `/contratos`          | Contratos                                                |
| `/fila-do-financeiro` | Fila do financeiro                                       |
| `/usuarios`           | Usuários                                                 |
| `/carga-do-historico` | Carga do histórico                                       |
| `/sincronizacao`      | Sincronização                                            |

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

For a known destination outside the active role's menu, the portal SHALL retain the layout and role menu and SHALL show `Sem acesso a esta página`, `O seu perfil não tem acesso a este endereço.`, and an `Ir para a página inicial` link to the role's landing page. The destination heading SHALL be absent.

#### Scenario: A seller opens an admin address

- **WHEN** a seller opens `/usuarios`
- **THEN** the no-access page appears with the seller menu and a link to `/clientes`.

#### Scenario: An admin opens the orders address

- **WHEN** an admin opens `/pedidos`
- **THEN** the no-access page appears with the admin menu and a link to `/usuarios`.

#### Scenario: A finance user or admin opens the at-risk customers address

- **WHEN** a finance user or admin opens `/clientes-em-risco`
- **THEN** the no-access page appears with that role's menu and a link to its landing page.

### Requirement: Unknown addresses show a Portuguese not-found page

The portal SHALL show a not-found page in Portuguese for unknown addresses.

#### Scenario: A user enters an unknown address

- **WHEN** a user navigates to `/qualquer-coisa`
- **THEN** the portal displays the heading `Página não encontrada`.

#### Scenario: The not-found page is legible in both color schemes

- **WHEN** a user whose system uses the light or the dark color scheme navigates to an unknown address
- **THEN** the not-found page passes the WCAG 2.1 A and AA checks, including color contrast.

### Requirement: The local development preview supports role selection

The local development preview SHALL offer a profile selector. Selecting a role SHALL open that role's landing page and SHALL retain the selection for the current tab session. The production build SHALL omit the selector.

#### Scenario: A reviewer selects the manager profile

- **WHEN** a reviewer selects Gerente in the local development preview
- **THEN** the preview opens Painel for Fernanda and shows the manager menu.
- **AND** reloading the page in the same tab retains the manager profile.

#### Scenario: An independent tab starts with the default profile

- **WHEN** a reviewer who selected Gerente opens the development preview in a new independent tab
- **THEN** the new tab opens Clientes for Patrícia and the existing tab retains the manager profile.

#### Scenario: A user opens the production build

- **WHEN** a user opens the production build
- **THEN** the local profile selector is absent.
