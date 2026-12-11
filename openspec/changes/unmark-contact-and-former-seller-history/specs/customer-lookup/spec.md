## ADDED Requirements

### Requirement: Customer history follows the record access

The customer history (`/clientes/{code}/historico`) SHALL show a former seller (`access: FORMER_SELLER`) only what the customer record shows them. It MUST NOT show them the overdue total, the `Em atraso` badge, the line about overdue and late-paid titles, or overdue facts in the message to the current seller. A full record SHALL keep showing them.

#### Scenario: Former seller opens the history

- **WHEN** a former seller opens the history of a customer with an overdue title and a title paid late
- **THEN** the titles are listed, and no overdue total, `Em atraso` badge, late-payment line or overdue fact in the message is shown

#### Scenario: Full record

- **WHEN** the current seller opens the same history
- **THEN** the overdue total, the `Em atraso` badge, the late-payment line and the overdue facts in the message are shown
