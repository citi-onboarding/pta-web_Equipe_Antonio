## ADDED Requirements

### Requirement: The contract proposal address is open only to the manager

The portal SHALL expose `/triagem/:id/contrato` within the protected portal for MANAGER only, using the same permission as `/contratos`, without a new menu entry, and with `Triagem` marked as the current menu page. For SELLER, FINANCE and ADMIN it SHALL show the no-access page with the role's menu and send no proposal request. A visitor without a session SHALL go to sign-in.

#### Scenario: The manager opens the proposal address

- **WHEN** a manager opens `/triagem/{id}/contrato?proposta={proposalId}`
- **THEN** the page renders inside the portal layout with the heading `Conferir contrato proposto` and `Triagem` marked as the current menu page

#### Scenario: Other roles cannot open the proposal address

- **WHEN** a seller, finance user or admin opens `/triagem/{id}/contrato?proposta={proposalId}`
- **THEN** `Você não tem acesso a esta página` appears with that role's menu, the heading `Conferir contrato proposto` is absent, and no proposal request is sent

#### Scenario: A visitor opens the proposal address

- **WHEN** a visitor without a session opens `/triagem/{id}/contrato`
- **THEN** the portal replaces the route with `/entrar` without requesting any proposal
