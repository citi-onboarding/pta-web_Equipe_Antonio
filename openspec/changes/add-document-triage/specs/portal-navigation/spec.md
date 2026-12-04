## ADDED Requirements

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
