## MODIFIED Requirements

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

### Requirement: The synchronization page lists the latest runs

The `Sincronização` page SHALL show `Administração · ERP` above its title and `Rode uma sincronização com o ERP e confira as 10 últimas execuções.` below it, then a card with `Sincronizar agora`. It SHALL list the 10 most recent runs from `GET /api/v1/erp-sync/runs`, newest first, in the shared table named `Últimas execuções` with the columns `Execução`, `Início`, `Resultado` and `Registros`: the kind (`Sincronização do ERP` or `Carga do histórico`), the start time in Recife (`dd/mm às HHhMM`), the result in Portuguese with text and glyph (`Concluída`, `Em andamento`, `Interrompida`, `Falhou`), and the number of saved records, with Brazilian thousands separators, and the failure kind below it when present. Failed and interrupted runs SHALL be marked as needing attention. It SHALL show `Carregando…` while pending, `Nenhuma execução registrada.` when empty, and an error with `Tentar novamente` when the read fails or breaks the contract.

#### Scenario: Recent runs

- **WHEN** an admin opens `/sincronizacao` and the API returns a completed ERP sync with 120 saved records and a failed run with kind `unavailable`
- **THEN** both runs appear in the returned order with their kind, Recife start time, result label and glyph, `120 registros salvos`, and the failure kind, and only the failed run is marked

#### Scenario: Runs cannot be read

- **WHEN** the runs request fails with 500
- **THEN** the list shows `Não foi possível carregar as execuções.` with `Tentar novamente`, and `Sincronizar agora` stays usable
