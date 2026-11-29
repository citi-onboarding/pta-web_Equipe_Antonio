## MODIFIED Requirements

### Requirement: The menu and landing page depend on the user's role

The portal SHALL display exactly the menu entries for the active role and SHALL open the corresponding landing page when the user visits the portal root.

| Role    | Menu entries                                                           | Landing page |
| ------- | ---------------------------------------------------------------------- | ------------ |
| SELLER  | Clientes, Meus pedidos, Triagem, Clientes em risco, Clientes em atraso | Clientes     |
| MANAGER | Clientes, Pedidos, Triagem, Painel, Clientes em risco, Contratos       | Painel       |
| FINANCE | Clientes, Pedidos, Painel, Fila do financeiro                          | Painel       |
| ADMIN   | Usuários, Carga do histórico, Sincronização                            | Usuários     |

#### Scenario: A seller enters the portal

- **WHEN** a seller visits the portal root
- **THEN** the Clientes page opens and the menu contains only Clientes, Meus pedidos, Triagem, Clientes em risco, and Clientes em atraso.

#### Scenario: A manager enters the portal

- **WHEN** a manager visits the portal root
- **THEN** the Painel page opens and the menu contains only Clientes, Pedidos, Triagem, Painel, Clientes em risco, and Contratos.

#### Scenario: A finance user enters the portal

- **WHEN** a finance user visits the portal root
- **THEN** the Painel page opens and the menu contains only Clientes, Pedidos, Painel, and Fila do financeiro.

#### Scenario: An admin enters the portal

- **WHEN** an admin visits the portal root
- **THEN** the Usuários page opens and the menu contains only Usuários, Carga do histórico, and Sincronização.

#### Scenario: A seller opens the overdue customers entry

- **WHEN** a seller selects Clientes em atraso in the menu
- **THEN** the address is `/clientes-em-atraso` and the heading Clientes em atraso appears inside the seller layout.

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

## REMOVED Requirements

### Requirement: Ten destinations display placeholder titles

**Reason**: `/painel` now shows the sales dashboard (capability `sales-dashboard`) and `/clientes-em-atraso` is a new destination, so the list of title-only pages no longer has ten entries.
**Migration**: Replaced by the requirement "Destinations without content yet display placeholder titles" below, which keeps the nine remaining title-only addresses and the role-dependent orders title unchanged.

## ADDED Requirements

### Requirement: Destinations without content yet display placeholder titles

The portal SHALL provide the following addresses whose page content consists of a title. The menu label and destination title for the orders address SHALL reflect the active role.

| Address               | Page title                                               |
| --------------------- | -------------------------------------------------------- |
| `/clientes`           | Clientes                                                 |
| `/pedidos`            | Meus pedidos for SELLER, Pedidos for MANAGER and FINANCE |
| `/triagem`            | Triagem                                                  |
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
