## ADDED Requirements

### Requirement: The monitoring metrics address is open only to managers

The portal SHALL expose `/metricas`, labelled `Métricas`, in the menu of the MANAGER after `Painel`. SELLER, FINANCE and ADMIN SHALL NOT see it, SHALL see `Você não tem acesso a esta página` when they open it, and no metrics request SHALL be made for them. A 403 from the server SHALL show the access-denied state.

#### Scenario: Menu by role

- **WHEN** each role opens the portal
- **THEN** only the MANAGER has `Métricas` in the menu

#### Scenario: Server refuses

- **WHEN** the metrics request answers 403
- **THEN** the access-denied state appears, not the error with retry
