# erp-sync-status Specification

## Purpose

Tell authenticated portal users how old the ERP data is so they can judge its freshness before relying on it.

## Requirements

### Requirement: The portal displays the last fully successful ERP synchronization

The portal SHALL show one status badge in the common authenticated header. It SHALL display the timestamp of the last fully successful synchronization in Recife time, in Brazilian Portuguese: `ERP sincronizado hoje às HH:MM` when it happened on the current Recife calendar day and `ERP sincronizado em dd/mm às HH:MM` otherwise. The text SHALL change from the first form to the second by itself at midnight in Recife, without a new request.

#### Scenario: T01 — Successful synchronization in the authenticated portal

- **WHEN** a SELLER, MANAGER, FINANCE, or ADMIN opens a permitted portal destination and the status reports a recent successful synchronization at 10h40 on 24/11
- **THEN** exactly one header badge displays, on that day, `ERP sincronizado hoje às 10:40` in its normal state, with a decorative green mark, including when a later attempt failed.

#### Scenario: T07 — Format valid timestamps with offsets and fractional seconds

- **WHEN** different offset representations of the same valid instant arrive, including a timestamp around midnight in Recife and a timestamp with six fractional digits
- **THEN** equivalent instants show the same Recife display regardless of the browser timezone, and `2026-11-24T02:05:00Z` displays as `ERP sincronizado hoje às 23:05` while it is 23/11 in Recife and as `ERP sincronizado em 23/11 às 23:05` from 24/11 on.
- **AND** `2026-11-24T13:40:00.123456Z` is accepted, contributes 123 milliseconds to the freshness calculation, and displays as `ERP sincronizado hoje às 10:40` on 24/11.

#### Scenario: T17 — The day turns in Recife

- **WHEN** the badge displays `ERP sincronizado hoje às 23:50` and midnight passes in Recife before the next status request
- **THEN** it displays `ERP sincronizado em 24/11 às 23:50`, whatever the time zone of the browser, and no request is made because of the change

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
- **THEN** the last validated timestamp remains visible with the status error as a separate sentence, `ERP sincronizado hoje às 13:02. Não foi possível consultar a sincronização do ERP`, in the normal state while the failure happens before the overdue limit.
- **AND** it shows the late-round warning once a request made after the limit also fails (T15).
- **AND** the next valid response replaces the displayed status and clears the refresh error.

### Requirement: Polling follows the active session and browser tab

The portal SHALL request status from the DistriLux API with the authenticated portal session. It SHALL refresh the status every five minutes while the tab is active. When the tab becomes visible, it SHALL request the status at once if the last answer is five minutes old or older, or if the overdue limit has passed since that answer.

#### Scenario: T06 — Navigation and tab visibility preserve polling

- **WHEN** an authenticated user navigates between permitted destinations in the same active tab
- **THEN** the header retains one badge without issuing an additional status request due to navigation.
- **AND** a scheduled refresh occurs at five minutes and updates the same badge.
- **WHEN** the tab becomes hidden
- **THEN** no scheduled request occurs while it stays hidden.
- **WHEN** it becomes visible again less than five minutes after the last answer, before the overdue limit
- **THEN** no request occurs at once. The next scheduled request occurs five minutes after the tab becomes visible.
- **WHEN** it becomes visible again five minutes or more after the last answer
- **THEN** the portal requests the status at once. A single polling sequence continues five minutes after that answer.

#### Scenario: T09 — Only a confirmed session reads the status

- **WHEN** the portal has no confirmed session
- **THEN** it sends no status request.
- **WHEN** it has a confirmed session
- **THEN** the status request uses the Bearer header and goes to the configured DistriLux API.
- **WHEN** the API rejects that session with HTTP 401 after a valid response
- **THEN** the previous timestamp disappears and no retry or scheduled request is issued for the rejected session.
- **AND** leaving and returning to the header after the normal cache lifetime sends no status request with the same rejected session.
- **AND** a new confirmed session resumes the query without displaying the previous session's cached status.
- **WHEN** the person selects `Sair` (S1-07) while the badge shows a timestamp
- **THEN** the portal opens `/entrar` and sends no further status request.

#### Scenario: T12 — Sign-in enables status on the standard portal route

- **WHEN** a visitor opens a protected destination before signing in
- **THEN** the portal opens sign-in without requesting ERP status.
- **WHEN** the visitor signs in successfully and S1-04 confirms the seller session
- **THEN** the ordinary portal header requests ERP status with the confirmed Bearer token and displays the last successful synchronization.

### Requirement: A late synchronization round is recognizable and accessible

The portal SHALL treat the ERP data as late when a round that should have completed has not: the last fully successful synchronization is older than the overdue limit, and the API answered after that limit was crossed. The overdue limit SHALL be the scheduler interval set in `VITE_ERP_SYNC_INTERVAL_MINUTES` (60 minutes by default) plus a 15-minute tolerance. The portal SHALL request the status at the instant the limit is crossed. It SHALL show a late round with a yellow warning, a decorative warning icon drawn in the text color, and the label `Dados do ERP de` followed by the formatted time and `· desatualizados`, so the text itself, not only the color or the icon, says that the data is out of date.

#### Scenario: T10 — The status crosses the overdue limit

- **WHEN** the interval is 60 minutes, the last successful synchronization happened at 13h02 on 24/11, and the 14h round fails
- **THEN** the badge keeps the normal state until 14h17. At 14h17 plus one millisecond the portal requests the status without waiting for the next poll.
- **AND** when that answer still reports 13h02, the badge displays `Dados do ERP de 24/11 às 13h02 · desatualizados`.
- **AND** an answer obtained exactly 75 minutes after the last success keeps the normal state.
- **AND** an answer received at 11h30 for a success at 10h05 on 24/11 displays `Dados do ERP de 24/11 às 10h05 · desatualizados`, and the warning icon is hidden from assistive technology.
- **AND** a subsequent answer with a more recent successful timestamp restores the normal state.

#### Scenario: T13 — Healthy rounds never show the warning

- **WHEN** the interval is 60 minutes and every hourly round finishes within three minutes
- **THEN** the badge never shows the warning over six hours, and the portal sends no request beyond the five-minute polling.
- **WHEN** the interval is 360 minutes and the rounds every six hours finish within three minutes
- **THEN** the badge never shows the warning over seven hours.

#### Scenario: T14 — A return to the tab confirms with the API before warning

- **WHEN** the tab returns at 13h30 holding an answer obtained at 12h10 for a success at 12h03, and the server already reports a success at 13h03
- **THEN** the portal requests the status at once and displays `ERP sincronizado hoje às 13:03` without showing the warning at any moment, including while the request is pending.
- **WHEN** the tab returns after the limit with an answer obtained before it, and the server still reports the old success
- **THEN** the warning appears after the answer to the request made at the return.

#### Scenario: T15 — The check at the limit fails

- **WHEN** the request made at the overdue limit and its retry fail
- **THEN** the badge shows `Dados do ERP de 24/11 às 13h02 · desatualizados. Não foi possível consultar a sincronização do ERP`, because no newer round could be confirmed.
- **AND** it keeps the normal state while that request is pending.
- **AND** the next valid answer with a more recent success clears the warning and the error.

#### Scenario: T16 — The scheduler interval is configurable

- **WHEN** `VITE_ERP_SYNC_INTERVAL_MINUTES` is `30`
- **THEN** the overdue limit is 45 minutes. After a success at 13h02 and a failed 13h30 round, the warning appears at 13h47.
- **WHEN** the value is not a whole number from 1 to 1440
- **THEN** environment validation stops the portal at page load with `Invalid environment variables`, as it does for an invalid API URL.

#### Scenario: T08 — The warning remains legible across sizes and themes

- **WHEN** an authenticated user with a late-round warning resizes the portal between 390 px and 1280 px in either color scheme
- **THEN** the badge and header controls remain visible without horizontal overflow, the mobile drawer remains keyboard-operable, and the status passes automated accessibility checks including contrast.
- **AND** at 390 px the menu control and the brand share the first header row, the badge takes the second row, and the warning icon stays beside its text.

### Requirement: An administrator runs a synchronization on demand

The `Sincronização` page, available only to ADMIN, SHALL offer a `Sincronizar agora` button that sends one `POST /api/v1/erp-sync/run` with the session token. While the round runs the button SHALL be unavailable, read `Sincronizando…`, and ignore further activation. Every outcome SHALL be announced in a status or alert message in Brazilian Portuguese, without raw API text:

| Answer                                                   | Message                                                                            |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 200 `completed`                                          | `Sincronização concluída.`                                                         |
| 200 `interrupted`                                        | `Sincronização interrompida antes do fim. Os dados salvos até ali foram mantidos.` |
| 200 `cooling_down` with `until`                          | `O ERP pediu uma pausa. Aguarde até <fim> para sincronizar de novo.`               |
| 409 `already_running`                                    | `Já há uma sincronização em andamento. Aguarde ela terminar.`                      |
| 502 `failed` with `kind`                                 | `A sincronização falhou: <motivo>. Tente novamente em alguns minutos.`             |
| 403                                                      | `Você não tem permissão para sincronizar.`                                         |
| network error, timeout, other status, contract violation | `Não foi possível sincronizar agora. Tente novamente em instantes.`                |

The `<fim>` SHALL be the end of the pause in Recife time: `HH:MM` when it falls on the current Recife calendar day, and `dd/mm às HHhMM` on a later day, since the ERP can ask for a pause of up to 24 hours. The `<motivo>` SHALL describe the failure kind in Portuguese: `rate_limited` as `o ERP limitou as consultas`, `unavailable` as `o ERP está fora do ar`, `rejected_credentials` as `o ERP recusou as credenciais do portal`, `timeout` as `o ERP demorou demais para responder`, `invalid_payload` as `o ERP enviou dados fora do formato`, `lease_lost` as `outra execução assumiu a rodada`, `unexpected` as `erro inesperado no servidor`, `not_found` as `o ERP não encontrou o recurso`, `invalid_request` as `o ERP recusou a consulta`, and any other kind as `erro inesperado (código <kind>)`, showing the code only when it has at most 40 lowercase letters, digits or underscores and `erro inesperado` otherwise. A 401 SHALL end the session as for any protected request. After any answer, the header status badge and the runs list SHALL be read again.

#### Scenario: A successful round refreshes the status

- **WHEN** an admin activates `Sincronizar agora` and the API answers 200 `completed`
- **THEN** exactly one run request is sent, the button reads `Sincronizando…` and is unavailable until the answer, `Sincronização concluída.` is announced, and the status badge and runs list are requested again

#### Scenario: The ERP asks for a pause

- **WHEN** the API answers 200 `cooling_down` with `until` `2026-12-05T18:40:00Z` at noon of 05/12/2026 in Recife
- **THEN** the page announces `O ERP pediu uma pausa. Aguarde até 15:40 para sincronizar de novo.`

#### Scenario: A pause that ends on a later day shows the date

- **WHEN** the API answers 200 `cooling_down` with `until` `2026-12-06T12:00:00Z` at noon of 05/12/2026 in Recife
- **THEN** the page announces `O ERP pediu uma pausa. Aguarde até 06/12 às 09h00 para sincronizar de novo.`

#### Scenario: Server-side failure kinds are named

- **WHEN** the API answers 502 `failed` with kind `unexpected`, `not_found` or `invalid_request`
- **THEN** the reason reads respectively `erro inesperado no servidor`, `o ERP não encontrou o recurso` or `o ERP recusou a consulta`, without a code

#### Scenario: A round fails or is already running

- **WHEN** the API answers 502 `failed` with kind `unavailable`, or 409 `already_running`
- **THEN** the page shows respectively `A sincronização falhou: o ERP está fora do ar. Tente novamente em alguns minutos.` or `Já há uma sincronização em andamento. Aguarde ela terminar.` and the button is available again

#### Scenario: Forbidden and unreachable

- **WHEN** the API answers 403, or the request cannot reach the API
- **THEN** the page shows respectively `Você não tem permissão para sincronizar.` or `Não foi possível sincronizar agora. Tente novamente em instantes.`

#### Scenario: Only the admin sees the action

- **WHEN** a SELLER, MANAGER or FINANCE user opens `/sincronizacao`
- **THEN** the access-denied page appears and no run request can be sent

### Requirement: The synchronization page lists the latest runs

The `Sincronização` page SHALL show `Administração · ERP` above its title and `Rode uma sincronização com o ERP e confira as 10 últimas execuções.` below it, then a card with `Sincronizar agora`. It SHALL list the 10 most recent runs from `GET /api/v1/erp-sync/runs`, newest first, in the shared table named `Últimas execuções` with the columns `Execução`, `Início`, `Resultado` and `Registros`: the kind (`Sincronização do ERP` or `Carga do histórico`), the start time in Recife (`dd/mm às HHhMM`), the result in Portuguese with text and glyph (`Concluída`, `Em andamento`, `Interrompida`, `Falhou`), and the number of saved records, with Brazilian thousands separators, and the failure kind below it when present. Failed and interrupted runs SHALL be marked as needing attention. It SHALL show `Carregando…` while pending, `Nenhuma execução registrada.` when empty, and an error with `Tentar novamente` when the read fails or breaks the contract.

#### Scenario: Recent runs

- **WHEN** an admin opens `/sincronizacao` and the API returns a completed ERP sync with 120 saved records and a failed run with kind `unavailable`
- **THEN** both runs appear in the returned order with their kind, Recife start time, result label and glyph, `120 registros salvos`, and the failure kind, and only the failed run is marked

#### Scenario: Runs cannot be read

- **WHEN** the runs request fails with 500
- **THEN** the list shows `Não foi possível carregar as execuções.` with `Tentar novamente`, and `Sincronizar agora` stays usable
