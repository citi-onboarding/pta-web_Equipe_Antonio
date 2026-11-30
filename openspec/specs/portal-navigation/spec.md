# portal-navigation Specification

## Purpose

Define which roles may open the portal routes. Only the customer record rule is here so far; the other navigation requirements are still in changes that are not archived.

## Requirements

### Requirement: Customer records share customer-list authorization

The portal SHALL expose `/clientes/:code` within the protected portal for SELLER, MANAGER and FINANCE using the same permission as `/clientes`, without a new menu entry. The existing `Clientes` menu link SHALL remain current on a record. An empty record code at `/clientes/` SHALL resolve to the list.

#### Scenario: Permitted record routes

- **WHEN** SELLER, MANAGER or FINANCE opens a permitted customer record URL
- **THEN** the record renders inside the portal layout with the company name as the page heading and `Clientes` marked as the current menu page

#### Scenario: ADMIN cannot query customers

- **WHEN** ADMIN opens `/clientes` or `/clientes/C0001`
- **THEN** `Você não tem acesso a esta página` appears and no customer request is made

#### Scenario: Visitor must sign in

- **WHEN** a visitor without a token opens either customer route
- **THEN** the portal replaces the route with `/entrar` without requesting customers

#### Scenario: Trailing slash is the list

- **WHEN** an authorized user opens `/clientes/`
- **THEN** the customer list appears without requesting an empty record code
