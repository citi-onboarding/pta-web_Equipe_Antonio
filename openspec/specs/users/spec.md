# users Specification

## Purpose

Lets the administrator see which accounts can sign in to the portal, with each account's e-mail, role and seller code.

## Requirements

### Requirement: The administrator sees every account

For an ADMIN, `/usuarios` SHALL show a table named `Usuários do portal` with the columns `E-mail`, `Perfil` and `Código de vendedor`, one row per account returned by the API, in the order received. The role MUST read `Vendedor`, `Gerente`, `Financeiro` or `Administrador`. An account without a seller code MUST show `—` and be announced as `Sem código de vendedor`. The screen SHALL be read-only.

#### Scenario: Accounts of every role

- **WHEN** an administrator opens `/usuarios` and the API returns one account of each role, out of alphabetical order
- **THEN** the table shows one row per account in the received order, with the role in Portuguese and the seller's code, the request carries the session token and no sample notice appears

#### Scenario: An account without a seller code

- **WHEN** an account has no seller code
- **THEN** its row shows `—` and a screen reader hears `Sem código de vendedor`, never `null` or an empty cell

#### Scenario: No accounts

- **WHEN** the API returns an empty list
- **THEN** `Nenhum usuário cadastrado.` appears and there is no table

#### Scenario: The administrator lands on the list

- **WHEN** an administrator signs in
- **THEN** `/usuarios` opens with `Administração · acessos`, the title Usuários and `Quem pode entrar no portal e com qual perfil.` above the list

### Requirement: Loading and failure are never mistaken for data

While the list is loading the screen SHALL show the status `Carregando…`. A failed or invalid response MUST show an alert reading `Não foi possível carregar os usuários.` with `Tentar novamente`, with no table and no sample account. The portal SHALL keep nothing from the response beyond id, e-mail, role and seller code.

#### Scenario: The list is loading

- **WHEN** the API has not answered yet
- **THEN** `Carregando…` is announced and neither a table nor the empty message appears

#### Scenario: The API fails and then recovers

- **WHEN** the API answers 500 or the network fails, and the user later presses Enter on `Tentar novamente` after it recovers
- **THEN** the alert appears with no table, and the retry shows the list

#### Scenario: The response does not match the contract

- **WHEN** the response has an unknown role or no list of accounts
- **THEN** the error state appears and no row is shown

#### Scenario: The response carries extra data

- **WHEN** an account in the response carries fields such as a password hash
- **THEN** the portal discards them

### Requirement: Only the administrator reads the list

The portal MUST NOT request the list for SELLER, MANAGER or FINANCE. An expired session SHALL end as on any protected request, and signing out MUST discard the loaded accounts.

#### Scenario: Another role types the address

- **WHEN** a seller, manager or finance user opens `/usuarios`
- **THEN** `Você não tem acesso a esta página` appears and no request for the list is sent

#### Scenario: The session expired

- **WHEN** the list request answers 401
- **THEN** the portal goes to `/entrar` and removes the session token

#### Scenario: The role changed on the server

- **WHEN** the list request answers 403
- **THEN** the error alert with `Tentar novamente` appears with no table and no sample account, and the session is kept

#### Scenario: Signing out

- **WHEN** an administrator with the list on screen signs out
- **THEN** the portal holds no account data

### Requirement: Sample accounts are chosen at build time and labelled

The data source SHALL be chosen by the build setting `VITE_USERS_SOURCE`, `api` by default, and any value other than `example` or `api` MUST be rejected. In example mode the screen SHALL show invented accounts under the notice `Contas inventadas · a lista real ainda não está ligada.` and send no request. API mode MUST NOT fall back to samples.

#### Scenario: Example build

- **WHEN** an administrator opens `/usuarios` in an example build
- **THEN** the notice and the sample accounts appear and no request is sent

#### Scenario: The setting is read

- **WHEN** the setting is absent, `example` or an unknown value
- **THEN** the portal uses `api`, uses the samples, or refuses to start naming the setting

### Requirement: The list works by keyboard, screen reader, phone and both themes

The screen SHALL expose its heading and table by role, pass the WCAG 2.1 A and AA checks and have no horizontal scroll at 390 px and 1280 px, in light and dark.

#### Scenario: Reaching the list by keyboard

- **WHEN** an administrator reaches `/usuarios` through the menu using the keyboard, at 390 px or 1280 px, in light or dark
- **THEN** the heading and table are available by role, no accessibility violation is found and the page does not scroll sideways
