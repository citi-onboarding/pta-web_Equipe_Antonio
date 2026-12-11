## ADDED Requirements

### Requirement: Browser test servers use complete source configuration

Every browser test server SHALL receive a value for every public `VITE_*_SOURCE` setting supported by the portal. The order-flow test server SHALL use the API data sources needed by the local contract fake.

#### Scenario: Sample-data browser tests

- **WHEN** the standard browser test server starts
- **THEN** every supported source setting has an explicit value and uses the sample data source

#### Scenario: API-mode order-flow browser tests

- **WHEN** the order-flow browser test server starts
- **THEN** every supported source setting has an explicit value, and order and customer lookup use the API data source
