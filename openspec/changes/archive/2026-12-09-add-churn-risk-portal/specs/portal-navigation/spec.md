## MODIFIED Requirements

### Requirement: Destinations without content yet display placeholder titles

The portal SHALL provide the following addresses whose page content consists of a title. `/contratos` is no longer a title-only destination: it shows the contracts list (capability `contracts`) and stays MANAGER-only. `/sincronizacao` is not one either: it runs and lists the ERP synchronizations (capability `erp-sync-status`). `/fila-do-financeiro` is not one either: it shows the finance queue (capability `orders`) for FINANCE and MANAGER. `/clientes-em-risco` is not one either: it shows the at-risk customers list (capability `churn-risk`) for MANAGER and SELLER. `/usuarios` SHALL also show `Administração · acessos` above its title and `Quem pode entrar no portal e com qual perfil.` below it, and nothing else, since the API has no list of users yet.

| Address     | Page title |
| ----------- | ---------- |
| `/usuarios` | Usuários   |

The orders address SHALL keep its role-dependent menu label and title.

#### Scenario: A user selects a menu destination

- **WHEN** a user selects a destination shown in their menu
- **THEN** the browser opens the corresponding address and its title appears inside the portal layout.

#### Scenario: A seller opens orders from the menu

- **WHEN** a seller selects Meus pedidos
- **THEN** the address is `/pedidos` and the title is Meus pedidos.

#### Scenario: A seller or manager opens the at-risk customers address

- **WHEN** a seller or manager opens `/clientes-em-risco` directly
- **THEN** the portal displays the Clientes em risco heading inside the role's layout and shows the at-risk customers content rather than a title only.

#### Scenario: A manager or finance user opens orders from the menu

- **WHEN** a manager or finance user selects Pedidos
- **THEN** the address is `/pedidos` and the title is Pedidos.

#### Scenario: A manager opens Contratos from the menu

- **WHEN** a manager selects Contratos
- **THEN** the address is `/contratos`, the title is Contratos, and the page shows more than the title.

#### Scenario: An administrator opens Usuários

- **WHEN** an administrator opens `/usuarios`
- **THEN** the page shows `Administração · acessos`, the title Usuários and `Quem pode entrar no portal e com qual perfil.`, with no list, table or sample users
