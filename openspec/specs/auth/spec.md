# auth Specification

## Purpose

Define how a rejected protected request ends the portal session and keeps one user's data away from the next. Sign-in and sign-out requirements are still in changes that are not archived.

## Requirements

### Requirement: Any protected unauthorized response ends the session

A 401 from any protected portal request MUST discard the token, clear all cached query data and replace the current route with `/entrar`, in that order. Repeated termination signals MUST be safe. No mounted view SHALL recreate a protected query after clearing the cache or show customer data from the ended session. A public login 401 MUST retain the existing wrong-password behavior and MUST NOT invoke protected-session termination.

#### Scenario: Customer search or record rejects the session

- **WHEN** a signed-in user viewing results or a record receives 401 from the next customer read
- **THEN** the token is empty, the entire query cache is empty, the tab lands on `/entrar` once using replacement navigation, and no customer data is visible
- **AND** no further customer request occurs in the following 500 ms

#### Scenario: Other protected requests reject the session

- **WHEN** a protected session check or ERP synchronization status request returns 401
- **THEN** the same token removal, whole-cache removal and replacement navigation occur without a surviving or recreated protected query

#### Scenario: Public wrong password remains a login error

- **WHEN** `POST /api/v1/auth/login` returns 401
- **THEN** the existing sign-in error appears without triggering protected-session termination

### Requirement: Logout rejection preserves cross-tab sign-out

Sign-out SHALL announce the departing user's id exactly once to other tabs even if a logout 401 has already removed the cached session. It MUST preserve the existing token-before-cache-before-navigation order and MUST NOT expose token or customer data in its announcement.

#### Scenario: Logout returns unauthorized

- **WHEN** the user selects `Sair` and the protected logout request returns 401
- **THEN** a listener on `distrilux-session` receives exactly one `{ type: "signed-out", userId }` announcement for that user
- **AND** the token and cache are empty and the tab is on `/entrar`

### Requirement: Customer data never survives a user change

The portal MUST discard the previous user's customer cache, search text and rendered data when a session ends, before rendering a subsequent signed-in user's data.

#### Scenario: User B signs in after user A leaves

- **WHEN** user A signs out from a customer record and user B signs in in the same tab
- **THEN** no name, figure or search text of A is visible before B's own requests answer
- **AND** A's token is never sent on B's requests
