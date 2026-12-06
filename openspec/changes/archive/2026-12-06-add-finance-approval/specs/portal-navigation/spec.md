## MODIFIED Requirements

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

## ADDED Requirements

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
