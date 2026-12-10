## ADDED Requirements

### Requirement: Refresh a customer on demand

Activating `Atualizar` SHALL send one refresh request, without a body, to the portal API for the shown customer, with the encoded code, wait up to 45 seconds and never retry it automatically. While it is pending the action SHALL be marked busy, further activations SHALL send nothing and one status region SHALL say `Atualizando…`. A successful answer SHALL replace the figures and the data time without another record read and SHALL announce `Atualizado às HHhMM` in Recife time. An older record read that answers later MUST NOT replace the refreshed figures.

A `429` of type `customer-refresh-too-soon` with an integer `retryAfter` from 1 to 120 SHALL announce `Aguarde 1 minuto para atualizar de novo` up to 60 seconds and `Aguarde 2 minutos para atualizar de novo` above it. Every other failure SHALL announce `Não foi possível atualizar agora. Mostrando dados de DD/MM às HHhMM`, with the time of the record on screen, or only `Não foi possível atualizar agora.` when it has none. A `503` of type `customer-refresh-unavailable` SHALL show the stored record it carries. After a `404`, a `403`, a success outside the record contract or a `503` whose record is invalid, the portal MUST NOT show that answer and SHALL read the record again once, letting that read decide the screen. A message SHALL NOT hide the data time, and an outcome MUST NOT appear on, or change, another customer's record.

#### Scenario: Successful refresh

- **WHEN** a record with data time `2026-12-07T13:00:00Z` and available `R$ 34.000,00` is refreshed and the answer reports available `R$ 40.000,00` refreshed at `2026-12-07T13:05:00Z`
- **THEN** exactly one refresh request is sent to the portal API and no further record read
- **AND** `R$ 40.000,00`, `Dados de 07/12 às 10h05` and `Atualizado às 10h05` are shown

#### Scenario: Encoded code

- **WHEN** the record code is `C 1/2` and it is refreshed
- **THEN** the request goes to `api/v1/customers/C%201%2F2/refresh`

#### Scenario: Every record reader can refresh

- **WHEN** a SELLER, MANAGER or FINANCE user opens a record
- **THEN** each can refresh it
- **AND** reopening the record afterwards shows the refreshed data time

#### Scenario: ERP unavailable

- **WHEN** the refresh answers 503 with the stored record, answers 500 or fails on the network
- **THEN** `Não foi possível atualizar agora. Mostrando dados de 07/12 às 10h00` is announced, beside the stored or shown figures

#### Scenario: Refresh asked too soon

- **WHEN** the too-soon answer carries `retryAfter` 1 or 60
- **THEN** `Aguarde 1 minuto para atualizar de novo` is announced
- **AND** 61 or 120 announce `Aguarde 2 minutos para atualizar de novo`
- **AND** a 429 of another type, or with `retryAfter` 0, 121 or 1.5, announces the failure message

#### Scenario: Failure without a data time

- **WHEN** a record with a null data time fails to refresh
- **THEN** only `Não foi possível atualizar agora.` is announced

#### Scenario: Older read answers late

- **WHEN** a record read still pending answers after a successful refresh
- **THEN** the refreshed figures remain

#### Scenario: Another customer

- **WHEN** the user opens customer B after a message, or while a refresh, of customer A
- **THEN** B shows neither A's message nor A's time, and a late answer for A does not change B

#### Scenario: Double activation

- **WHEN** `Atualizar` is activated twice quickly
- **THEN** one request is sent, the action is marked busy and `Atualizando…` is announced

#### Scenario: Long wait

- **WHEN** the answer arrives after 32 seconds
- **THEN** the refresh succeeds
- **AND** with no answer at 45 seconds the failure message is announced and the figures remain

#### Scenario: No longer the seller's customer

- **WHEN** the refresh answers 404 and the following record read answers 403
- **THEN** `Você não tem acesso a este cliente.` is shown

#### Scenario: Unusable answers

- **WHEN** a success has null credit fields, or a 503 carries an invalid record
- **THEN** that data is never shown, the failure message is announced and exactly one new record read is sent
- **AND** when that read succeeds the message stays beside its figures

#### Scenario: Keyboard and narrow screens

- **WHEN** a sample record is refreshed by keyboard at phone and desktop widths
- **THEN** the success is announced in the status region, no customer API request is made, nothing scrolls horizontally and automated accessibility checks report no violations

## MODIFIED Requirements

### Requirement: Real reads preserve the customer contract

Real customer reads SHALL use the protected portal API with the session Bearer token, encoded search parameters and encoded record codes. Responses MUST satisfy the supplied S1-18 contract: a search envelope of at most 20 summaries; statuses ATIVO, BLOQUEADO or INATIVO; integer cents, title numbers and days overdue; civil dates in YYYY-MM-DD; all required identity, credit, title, eligibility and as-of fields; and a required `dataAsOf` that is null or a date-time with `Z` or an offset and at most three fraction digits. Eligibility reasons MUST be ordered OVERDUE_RECEIVABLES, CUSTOMER_BLOCKED, CUSTOMER_INACTIVE and match the title list/status exactly, with allowed true exactly when reasons are empty. Reads MUST respect cancellation. Automatic retries SHALL be absent for 400, 401, 403, 404 and invalid contracts, and limited to one for other failures.

#### Scenario: Parameters are safely encoded

- **WHEN** the search is `construção 12/3` or the record code is `C 1/2`
- **THEN** the requests use respectively `api/v1/customers?search=constru%C3%A7%C3%A3o+12%2F3` and `api/v1/customers/C%201%2F2`, with Bearer authentication and without changing the API origin
- **AND** cancellation aborts the reads and only validated data is used

#### Scenario: Repeated reads reuse fresh data

- **WHEN** the same term is searched twice or the same record is opened twice within the 60-second stale period for the same source and session
- **THEN** exactly one request is sent for that term or record
- **AND** different terms, codes or sources do not reuse each other's answers

#### Scenario: Failure retry policy

- **WHEN** a read fails with 400, 401, 403, 404 or an invalid response contract
- **THEN** it is not automatically retried
- **AND** another failure is automatically retried at most once before the error is shown

#### Scenario: Data time in the contract

- **WHEN** a record carries a null `dataAsOf` or a date-time with offset
- **THEN** it is accepted and its time can be displayed
- **AND** a record with a missing or date-only `dataAsOf`, or with more than three fraction digits, shows the generic error

### Requirement: Current search and read failures take precedence

The portal SHALL show `Carregando…` while awaiting a requested answer, except while a newer customer search is pending after a successful one: it SHALL then keep the last successful results, mark that list as busy and show the status `Atualizando…` until the new answer arrives. The 20-result notice applies to the results on screen. Text shorter than two characters MUST remove those results, and results removed by a failure MUST NOT come back. An abandoned search's late answer SHALL never be shown. A failed search or record read MUST hide prior figures/results and show `Não foi possível carregar os dados.` with `Tentar novamente`, except the record's specific 400, 403 and 404 messages. Failures MUST NOT fall back to examples. A failed manual refresh of a shown record is not a read failure: it SHALL keep the record on screen.

#### Scenario: Late abandoned answer

- **WHEN** `ab` is requested, `abc` is subsequently requested and answered, and the delayed `ab` answer finally arrives
- **THEN** only the `abc` results remain visible

#### Scenario: Previous results stay while the next search is pending

- **WHEN** a search has succeeded and the user types another character
- **THEN** during the delay and the request the previous results stay visible, the list is marked busy and the status `Atualizando…` appears
- **AND** when the new answer arrives only it is shown, without `Atualizando…`
- **AND** a first search, with no earlier result, shows `Carregando…` instead

#### Scenario: A refined search fails

- **WHEN** a search has succeeded, the user types more characters and that search fails with 500
- **THEN** the earlier results disappear and only the generic error and retry action appear
- **AND** the earlier results do not come back while retrying or typing again

#### Scenario: A new search fails after a successful one

- **WHEN** a first search succeeds and a different term fails with 500
- **THEN** the old results disappear and only the generic error and retry action appear
- **AND** activating retry requests the current term again and shows its results if successful, without writing to storage

#### Scenario: Record failure messages and retry

- **WHEN** a record returns 403, 404 or 400
- **THEN** it shows respectively `Você não tem acesso a este cliente.`, `Cliente não encontrado.` or, for 400, also `Cliente não encontrado.`, with no figures, no retry action and only one request
- **AND** 500 and network failures show the generic error with retry; a subsequent successful retry shows the record
- **AND** every one of these failures keeps `Ficha do cliente` as the sole page heading and the `← Clientes` link, which returns to `/clientes`

#### Scenario: Heading and way back while loading

- **WHEN** a record is still loading and then answers successfully
- **THEN** while loading, `Ficha do cliente` is the sole page heading and the `← Clientes` link is present
- **AND** once shown, the company name is the sole page heading and there is still exactly one `← Clientes` link

#### Scenario: Invalid responses expose no partial data

- **WHEN** a response lacks CNPJ, has status `ATIVADO`, has a non-array customer list, has due date `29/11/2026`, has fractional credit cents, or lacks order eligibility
- **THEN** the generic error is shown without partial rows or figures
- **AND** the invalid response body is neither rendered nor logged to the console

#### Scenario: Invalid long code fails safely

- **WHEN** a 65-character record code receives 400 from the server
- **THEN** `Cliente não encontrado.` is shown, with no retry action and without a crash

#### Scenario: A failed refresh keeps the figures

- **WHEN** a record is shown and its manual refresh fails with 503, 500 or a network error
- **THEN** the figures stay visible and the page never changes to the record error state

### Requirement: Invented examples are explicit and deterministic

The default customer source SHALL remain `example` for unrelated customer views; only `example` and `api` SHALL be accepted as `VITE_CUSTOMER_LOOKUP_SOURCE` build settings. In the seller's order flow, customer reads MUST use the API whenever `VITE_ORDERS_SOURCE` is `api`, including when the customer setting says `example`. Example customer records SHALL appear only when both settings are `example`. Every example list and record SHALL show `Dados de exemplo · os números reais entram quando o servidor estiver pronto` as a note and SHALL send no customer API request. API mode MUST hide the note and MUST never fall back to sample data. Examples SHALL satisfy the real contract, contain no customer/seller identities from the supplied client material, and behave like the server's matching and portfolio rules. Every sample record SHALL carry a data time. Refreshing a permitted sample SHALL succeed without any request, with the current time as both its data time and refresh time; refreshing an unknown code or, for a SELLER, a sample outside the portfolio SHALL fail with 404.

#### Scenario: Source setting and notices

- **WHEN** both settings are `example` and a seller opens customer search or a record
- **THEN** the sample note is visible and no customer API request is made
- **AND** `api` in either setting selects real seller customer reads without the sample note or failure fallback, while an invalid customer setting is rejected

#### Scenario: Sample search normalization and boundaries

- **WHEN** sample searches vary case, accents, code fragments, CNPJ digits/punctuation and surrounding spaces
- **THEN** name/code matching ignores case and accents, digit-only CNPJ comparison applies only to text containing digits and CNPJ punctuation, and surrounding spaces are ignored
- **AND** trimmed text shorter than two or longer than 100 characters fails with 400, matches are alphabetized by company name and limited to 20
- **AND** invented names carry their Portuguese accents and are still found by text typed without them

#### Scenario: Invented seller portfolio

- **WHEN** SELLER searches `pitanga` with both settings as `example`
- **THEN** exactly the invented `Obras Pitanga Ltda` customer from seller `Marina Teixeira` is returned, also visible to MANAGER
- **AND** SELLER cannot find other sellers' customers, opening foreign sample `EX-C-9999` returns 403, unknown codes return 404, and MANAGER and FINANCE can view all sample portfolios

#### Scenario: Samples remain current in Recife

- **WHEN** samples are read at `2026-11-30T02:30:00Z` and `2026-11-30T03:30:00Z`
- **THEN** their as-of dates follow Recife's respective days `2026-11-29` and `2026-11-30`, with Pitanga's overdue title dated twelve days earlier and marked `12 dias`
- **AND** all samples satisfy the real contract, including blocked, inactive, blocked-with-overdue, active-without-titles and negative-available-credit cases

#### Scenario: Sample identity provenance

- **WHEN** every sample company name, seller name, distinctive name word, CNPJ digit sequence and code is compared against the supplied commercial spreadsheets, titles CSV, order PDFs and contract PDFs
- **THEN** there are zero occurrences and that result is recorded with the delivered change evidence

#### Scenario: Refreshing a sample

- **WHEN** a permitted sample record is refreshed
- **THEN** it answers the sample with the current time and no customer API request is made
- **AND** an unknown code and, for a SELLER, `EX-C-9999` are both refused with 404

### Requirement: Display server credit and civil dates exactly

A loaded record SHALL show the company name as the sole page heading, status outside that heading, `C… · CNPJ …`, and `Segmento`, `Cidade/UF`, `Vendedor` and `Status`. When the record has at least one overdue receivable, a `Títulos vencidos` badge with text and the restriction glyph SHALL appear beside the status badge; it SHALL be absent otherwise. The `← Clientes` link SHALL point to `/clientes` and bring back the search the user came from through history state, or an empty search when the record was not opened from a search, and MUST be present once while the record is loading, after it fails and when it is shown. While the record is loading or after it fails, the sole page heading SHALL be `Ficha do cliente`. `Limite disponível` SHALL show `Limite de crédito`, `− Em aberto`, `− Vencido`, `= Disponível` in that order, with the available figure most prominent. The portal MUST display received available cents without recomputing them. Currency SHALL be Brazilian reais, with a typographic minus for negatives. Civil dates SHALL retain the received calendar day. Money, CNPJ, codes and title numbers SHALL use tabular numerals. A loaded record SHALL offer an `Atualizar` action to every role that can open it and, when it carries a data time, SHALL show `Dados de DD/MM às HHhMM` in Recife time; without one it SHALL show no time line.

#### Scenario: Customer credit and overdue title

- **WHEN** a record has credit 5000000, open 1800000, overdue 600000 and available 2600000 cents, and a title 12 days overdue for 600000 cents
- **THEN** its identity and all four credit rows show the received data, respectively `R$ 50.000,00`, `R$ 18.000,00`, `R$ 6.000,00`, `R$ 26.000,00`
- **AND** the overdue table has `Título`, `Vencimento`, `Dias de atraso`, `Valor` headers and shows the title number, formatted date, `12 dias` and `R$ 6.000,00`
- **AND** the back link returns to the list

#### Scenario: Overdue badge beside the status

- **WHEN** an active record has one or more overdue receivables
- **THEN** the `Ativo` badge and a `Títulos vencidos` badge appear side by side under the company name, each with text and its own glyph
- **WHEN** the record has no overdue receivables
- **THEN** only the status badge appears

#### Scenario: Back link without a search

- **WHEN** a user opens `/clientes/<code>` directly
- **THEN** `← Clientes` points to `/clientes` and following it shows an empty search

#### Scenario: Available figure is never recalculated

- **WHEN** the same record instead reports available cents of 1 or -50000
- **THEN** the available row shows respectively `R$ 0,01` or `−R$ 500,00`, regardless of the other amounts

#### Scenario: Civil dates and singular days

- **WHEN** overdue titles have dates `2026-12-01` and `2026-11-30`, including one with one day overdue
- **THEN** the dates show `01/12/2026` and `30/11/2026` without a time-zone shift, and one day shows `1 dia`
- **AND** money, CNPJ, codes and title numbers use tabular numerals

#### Scenario: No overdue titles

- **WHEN** the record has no overdue receivables
- **THEN** `Nenhum título vencido.` appears instead of an overdue table

#### Scenario: CNPJ and leading zeros

- **WHEN** the received CNPJ is `12345678000190` or `12.345.678/0001-90`
- **THEN** it displays as `12.345.678/0001-90`
- **AND** values with 13 or 15 digits, an empty string, and non-numeric text display unchanged, and code `C0007` retains its leading zeros

#### Scenario: Time of the data

- **WHEN** a record has data time `2026-12-07T13:00:00Z`
- **THEN** it shows `Dados de 07/12 às 10h00` and an `Atualizar` action

#### Scenario: Unknown data time

- **WHEN** a record has a null data time
- **THEN** no `Dados de` line is shown and `Atualizar` is still offered
