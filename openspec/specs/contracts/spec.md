# contracts Specification

## Purpose

Show the DistriLux sales manager every supply contract with its notice deadline and the situation the server computed for it, so that each renewal decision is taken in time (US-021, RN-11).

## Requirements

### Requirement: The manager sees every contract ordered by notice deadline

On `/contratos`, the portal SHALL show one row per contract returned by the contracts source, with the customer's company name, the contract number, the end of validity and the notice deadline, both as `dd/mm/aaaa`, and the situation. Rows SHALL keep the order the source returns, which is by ascending notice deadline (nearest first, past deadlines before future ones), then by number. Dates SHALL be shown as the same calendar day the source sends, whatever the browser's time zone. The page SHALL show, above its title, `Contratos · situação em dd/mm/aaaa` with the reference date `asOf`, or with the current day in Recife while the list is loading or has failed, and below the title `Contratos de fornecimento ordenados pela data limite de aviso, para decidir cada renovação a tempo.`. Rows whose notice deadline is past or near (`notice_overdue` and `notify_by`) SHALL be marked as needing attention.

#### Scenario: The list shows each contract's fields in the source's order

- **WHEN** the source returns contracts `CT-2` (notice deadline 2026-12-02) and `CT-1` (notice deadline 2027-03-01), in that order, with `asOf` 2026-12-04
- **THEN** the page shows `CT-2` before `CT-1`, each with its company name, end of validity and notice deadline as `dd/mm/aaaa`, and `Contratos · situação em 04/12/2026` above the title.

#### Scenario: A date keeps its calendar day in any time zone

- **WHEN** a contract ends on 2027-01-01, `asOf` is 2026-12-31 and the browser runs in a time zone west of UTC
- **THEN** the end of validity is shown as `01/01/2027` and the reference date as `31/12/2026`.

#### Scenario: The reference date before the list arrives

- **WHEN** the request fails on 2026-12-07 in Recife
- **THEN** `Contratos · situação em 07/12/2026` appears above the title.

#### Scenario: Contracts that need attention

- **WHEN** the list has one contract in each situation
- **THEN** only the `notice_overdue` and the `notify_by` rows are marked.

### Requirement: Each situation has its own label, icon and color, and an amendment is marked

The portal SHALL show the situation the source sends, without deriving it from the dates: `on_track` as `Em dia`, `notify_by` as `Avisar até <notice deadline as dd/mm/aaaa>`, `notice_overdue` as `Prazo de aviso vencido` and `expired` as `Vencido`. Each of the four situations SHALL have a distinct color and a distinct icon next to its label, so that no situation depends on color alone, and SHALL meet WCAG 2.1 AA contrast in light and dark color schemes. A contract with `hasAmendment` true SHALL show the text mark `Aditivo`; a contract without one SHALL show no mark.

#### Scenario: The four situations have their labels

- **WHEN** the source returns one contract in each situation, the `notify_by` one with notice deadline 2026-12-15
- **THEN** the rows show `Em dia`, `Avisar até 15/12/2026`, `Prazo de aviso vencido` and `Vencido`, each with an icon, and no two situations share the same icon or color.

#### Scenario: The page does not recompute the situation

- **WHEN** the source returns a contract whose notice deadline is far in the future but whose situation is `notice_overdue`
- **THEN** the row shows `Prazo de aviso vencido`, as sent.

#### Scenario: An amended contract carries the mark

- **WHEN** the source returns one contract with `hasAmendment` true and another with `hasAmendment` false
- **THEN** only the first row shows `Aditivo`.

#### Scenario: The situations stay readable in both color schemes

- **WHEN** the list with the four situations and an amendment mark is checked with axe at 390 px and 1280 px, in light and dark color schemes
- **THEN** there is no WCAG 2.1 AA violation and the page has no horizontal scroll.

### Requirement: An empty list and a failure have their own messages

When the source returns no contract, the page SHALL show `Nenhum contrato cadastrado` and no table. When the request fails (network failure, HTTP error, or a body outside the documented response shape, including an unknown situation or a malformed date), the page SHALL show `Não foi possível carregar os contratos.` with a `Tentar de novo` button, and SHALL NOT show contract rows, sample contracts or the sample-data notice in their place. `Tentar de novo` SHALL repeat the request and show the list when it succeeds.

#### Scenario: No contract

- **WHEN** the source returns an empty list
- **THEN** the page shows `Nenhum contrato cadastrado` and no table.

#### Scenario: The API is down and the manager retries

- **WHEN** the contracts request answers with a server error and, after `Tentar de novo`, answers with a valid list
- **THEN** the page first shows `Não foi possível carregar os contratos.` with `Tentar de novo` and no rows, then shows the list.

#### Scenario: A response outside the contract becomes the error

- **WHEN** the API answers 200 with a contract whose situation is `ok`, or whose notice deadline is `02/12/2026`
- **THEN** the page shows the error message with `Tentar de novo` and no contract row.

### Requirement: A public build setting chooses sample or real contracts

The portal SHALL read the public setting `VITE_CONTRACTS_SOURCE`, whose only accepted values are `example` and `api`, and SHALL use `example` when it is absent. A value outside these two SHALL stop the portal at start-up with an error that names the setting. In `example` mode `/contratos` SHALL show sample contracts with the note `Contratos inventados · a lista real ainda não está ligada.` and SHALL send no contracts request. In `api` mode it SHALL request `GET /api/v1/contracts` with the session token in the `Authorization` header, SHALL NOT show the note and SHALL NOT fall back to samples after a failure.

#### Scenario: The setting is absent

- **WHEN** the portal is built without `VITE_CONTRACTS_SOURCE`
- **THEN** it runs in `example` mode.

#### Scenario: The setting has an unknown value

- **WHEN** `VITE_CONTRACTS_SOURCE` is `real`
- **THEN** reading the environment fails with an error that names `VITE_CONTRACTS_SOURCE`.

#### Scenario: Sample mode labels the contracts and stays offline

- **WHEN** a manager opens `/contratos` in `example` mode
- **THEN** sample contracts appear with the sample-data note and no request to `/api/v1/contracts` reaches the network.

#### Scenario: Real mode calls the API with the session token

- **WHEN** a manager opens `/contratos` in `api` mode
- **THEN** the portal requests `GET /api/v1/contracts` on the API origin with `Authorization: Bearer <session token>`, shows the returned contracts and does not show the note.

### Requirement: Sample contracts are fictitious and have the API's shape

Sample contracts SHALL pass the same validation as the real response, SHALL use only invented company names and contract numbers, with no customer name, code, CNPJ or contract number from the DistriLux material, and SHALL be consistent the way real responses are: one contract in each of the four situations, at least one with an amendment, each notice deadline before its end of validity, `asOf` equal to today in Recife, and the list ordered by ascending notice deadline then by number. Each sample situation SHALL agree with the RN-11 rule applied to its own dates on `asOf` (more than 30 days to the notice deadline is `on_track`, 30 or fewer is `notify_by`, a past deadline within validity is `notice_overdue`, a past end of validity is `expired`).

#### Scenario: Sample contracts pass the response validation and are ordered

- **WHEN** the sample list for any day is checked against the response validation
- **THEN** it is accepted, has one contract in each situation and at least one amendment, and is ordered by ascending notice deadline then by number.

#### Scenario: Sample situations agree with their dates

- **WHEN** the sample list is built for a given instant
- **THEN** `asOf` is that instant's calendar day in Recife and every situation matches RN-11 applied to that contract's dates on `asOf`.

### Requirement: The contracts page counts the contracts per situation

Above the table, the page SHALL show four cards counted from the returned list, in this order: `Prazo de aviso vencido`, `Avisar em breve`, `Em dia` and `Vencido`, each with the icon and colors of its situation and the number of contracts in it, zero included. The count SHALL use the situation as sent, and the cards SHALL NOT appear for an empty list, a failure or while loading. The period behind `Avisar em breve` is set on the server, so the card does not name it.

#### Scenario: Counts of a list

- **WHEN** the source returns one `notice_overdue` and one `on_track` contract
- **THEN** the cards read `Prazo de aviso vencido` 1, `Avisar em breve` 0, `Em dia` 1 and `Vencido` 0, in that order

#### Scenario: No cards without contracts

- **WHEN** the source returns an empty list
- **THEN** no count card appears.
