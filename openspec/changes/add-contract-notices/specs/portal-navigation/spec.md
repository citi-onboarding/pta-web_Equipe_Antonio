## ADDED Requirements

### Requirement: Manager navigation reports contract notices

The portal SHALL show the number of contract notices next to Contratos for MANAGER when the notices source matches the contracts page source and the request succeeds with at least one contract notice. The count SHALL be accessible in the link name. Loading, failed, invalid, zero-notice, and mismatched-source responses SHALL show no count.

#### Scenario: Manager count is accessible on desktop and drawer

- **WHEN** a manager has two API-backed contract notices
- **THEN** the Contratos link is named `Contratos (2 contratos pedem aviso)` in desktop navigation and the drawer, while the numeric badge is hidden from assistive technology

#### Scenario: Singular count

- **WHEN** a manager has one API-backed contract notice
- **THEN** the link is named `Contratos (1 contrato pede aviso)`

#### Scenario: Sample count is accessible without an API request

- **WHEN** a manager uses the sample contracts and notices sources
- **THEN** the Contratos link reports the two invented notices and no API request is sent

#### Scenario: No count for empty, loading, or failed notices

- **WHEN** the manager's notices are loading, invalid, failed, contain no contract notices, or use a source different from the contracts page
- **THEN** the menu link is named only `Contratos` and has no count

#### Scenario: Other roles do not request counts

- **WHEN** SELLER, FINANCE, or ADMIN opens the portal
- **THEN** navigation makes no notices request for a count

#### Scenario: Count and strip share notice data

- **WHEN** a manager opens the contracts page and invalidates the contracts query family
- **THEN** the page strip and navigation count share one request and update from its refetch
