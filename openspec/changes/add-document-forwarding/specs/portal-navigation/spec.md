## ADDED Requirements

### Requirement: Forwarded documents have their own entry and address

The portal SHALL expose `/documentos-encaminhados` with the menu label `Documentos encaminhados` for SELLER, MANAGER and FINANCE. The entry SHALL appear after `Triagem` for SELLER and MANAGER and after `Fila do financeiro` for FINANCE. ADMIN SHALL have no entry and SHALL see the no-access page at that address; a visitor SHALL be sent to sign in. FINANCE SHALL gain no entry or access to `/triagem`.

#### Scenario: Menus

- **WHEN** a seller, a manager or a finance user opens the portal
- **THEN** `Documentos encaminhados` appears in the position above and the other entries keep their order

#### Scenario: Admin

- **WHEN** an admin opens `/documentos-encaminhados`
- **THEN** the no-access page appears and the menu has no such entry

#### Scenario: Finance keeps no triage

- **WHEN** a finance user opens `/triagem`
- **THEN** the no-access page appears
