## Purpose

Tell authenticated portal users how old the ERP data is so they can judge its freshness before relying on it.

## ADDED Requirements

### Requirement: The portal displays the last fully successful ERP synchronization

The portal SHALL show one status badge in the common authenticated header. It SHALL display the timestamp of the last fully successful synchronization in Recife time, using the format `dd/mm às HHhMM` in Brazilian Portuguese.

#### Scenario: T01 — Successful synchronization in the authenticated portal

- **WHEN** a SELLER, MANAGER, FINANCE, or ADMIN opens a permitted portal destination and the status reports a recent successful synchronization at 10h40 on 24/11
- **THEN** exactly one header badge displays `Atualizado em 24/11 às 10h40` in its normal state, including when a later attempt failed.

#### Scenario: T07 — Format valid timestamps with offsets and fractional seconds

- **WHEN** different offset representations of the same valid instant arrive, including a timestamp around midnight in Recife and a timestamp with six fractional digits
- **THEN** equivalent instants show the same Recife display regardless of the browser timezone, and `2026-11-24T02:05:00Z` displays as `23/11 às 23h05`.
- **AND** `2026-11-24T13:40:00.123456Z` is accepted, contributes 123 milliseconds to the freshness calculation, and displays as `24/11 às 10h40`.

### Requirement: The portal communicates unavailable and empty status

The portal SHALL distinguish pending requests, invalid or unavailable responses, and a valid report with no fully successful synchronization. It SHALL keep the current page usable while displaying these states.

#### Scenario: T02 — Initial status is pending

- **WHEN** the first authenticated status request is pending
- **THEN** the header displays `Consultando sincronização do ERP…` with no timestamp and replaces it with the validated timestamp when the request succeeds.

#### Scenario: T03 — HTTP 200 contains invalid status data

- **WHEN** a response omits a required field, uses an incorrect type, contains an unknown outcome, or carries an impossible calendar timestamp
- **THEN** the portal shows `Não foi possível consultar a sincronização do ERP` without fabricating a timestamp.

#### Scenario: T04 — No synchronization has completed

- **WHEN** a valid response reports no successful synchronization, including after a failed attempt
- **THEN** the header displays `Nenhuma sincronização do ERP concluída` without a timestamp or stale styling.

#### Scenario: T05 — A request fails and a later poll recovers

- **WHEN** an initial request times out or fails on the server
- **THEN** the status error appears after the configured retry and the current page remains usable.
- **WHEN** a refresh fails for an authorized session after valid status was displayed
- **THEN** the last validated timestamp remains visible with the status error and becomes stale if it crosses the one-hour threshold during the error.
- **AND** the next valid response replaces the displayed status and clears the refresh error.

### Requirement: Polling follows the active session and browser tab

The portal SHALL request status from the DistriLux API with the authenticated portal session. It SHALL refresh the status every five minutes while the tab is active.

#### Scenario: T06 — Navigation and tab visibility preserve polling

- **WHEN** an authenticated user navigates between permitted destinations in the same active tab
- **THEN** the header retains one badge without issuing an additional status request due to navigation.
- **AND** a scheduled refresh occurs at five minutes and updates the same badge.
- **WHEN** the tab becomes hidden and later visible again
- **THEN** no scheduled request occurs while hidden. The next scheduled request occurs five minutes after the tab becomes visible, and a single polling sequence continues from there.

#### Scenario: T09 — Only a confirmed session reads the status

- **WHEN** the portal has no confirmed session or is showing a preview-only layout
- **THEN** it sends no status request.
- **WHEN** it has a confirmed session
- **THEN** the status request uses the Bearer header and goes to the configured DistriLux API.
- **WHEN** the API rejects that session with HTTP 401 after a valid response
- **THEN** the previous timestamp disappears and no retry or scheduled request is issued for the rejected session.
- **AND** leaving and returning to the header after the normal cache lifetime sends no status request with the same rejected session.
- **AND** a new confirmed session resumes the query without displaying the previous session's cached status.

#### Scenario: T12 — Sign-in enables status on the standard portal route

- **WHEN** a visitor opens a protected destination before signing in
- **THEN** the portal opens sign-in without requesting ERP status.
- **WHEN** the visitor signs in successfully and S1-04 confirms the seller session
- **THEN** the ordinary portal header requests ERP status with the confirmed Bearer token and displays the last successful synchronization.

### Requirement: The stale status is recognizable and accessible

The portal SHALL distinguish ERP data older than one hour with a yellow warning and the label `Dados do ERP de` followed by the formatted time.

#### Scenario: T10 — The status crosses the one-hour boundary

- **WHEN** the successful timestamp is just under one hour old or exactly one hour old
- **THEN** the badge shows the normal state.
- **WHEN** its age exceeds one hour, including as time advances on the open page without a new response
- **THEN** the warning appears. At 11h30 with the last successful synchronization at 10h05 on 24/11, it displays `Dados do ERP de 24/11 às 10h05`.
- **AND** a subsequent poll with a more recent successful timestamp restores the normal state.

#### Scenario: T08 — The warning remains legible across sizes and themes

- **WHEN** an authenticated user with a stale status resizes the portal between 390 px and 1280 px in either color scheme
- **THEN** the badge and header controls remain visible without horizontal overflow, the mobile drawer remains keyboard-operable, and the status passes automated accessibility checks including contrast.
