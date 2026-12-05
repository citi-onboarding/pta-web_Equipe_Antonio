## MODIFIED Requirements

### Requirement: Destinations without content yet display placeholder titles

The portal SHALL provide the following addresses whose page content consists of a title. The menu label and destination title for the orders address SHALL reflect the active role. `/contratos` is no longer a title-only destination: it shows the contracts list (capability `contracts`) and stays MANAGER-only.

| Address               | Page title                                               |
| --------------------- | -------------------------------------------------------- |
| `/clientes`           | Clientes                                                 |
| `/pedidos`            | Meus pedidos for SELLER, Pedidos for MANAGER and FINANCE |
| `/triagem`            | Triagem                                                  |
| `/clientes-em-risco`  | Clientes em risco                                        |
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

#### Scenario: A manager opens Contratos from the menu

- **WHEN** a manager selects Contratos
- **THEN** the address is `/contratos`, the title is Contratos, and the page shows more than the title.
