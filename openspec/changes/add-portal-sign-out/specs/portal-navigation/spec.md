## MODIFIED Requirements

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
