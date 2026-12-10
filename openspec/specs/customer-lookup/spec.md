# customer-lookup Specification

## Purpose

Let portal users search their permitted customers and inspect server-provided credit and overdue receivables, with explicit sample-data and unavailable-order notices.

## Requirements

### Requirement: Recent customers on an empty search

When the trimmed search field is empty, the portal SHALL show the named section `Recentes` below the search field, with card headings one level below the section heading. In API mode, the portal SHALL use its session authorization for `GET /api/v1/customers/recent` and display the received order and membership. The server is authoritative for portfolios, ranking and the overdue flag. SELLER receives current-portfolio recent customers, including after transfers. MANAGER and FINANCE may receive customers from any portfolio. The portal MUST NOT request the list for ADMIN. Recent and search responses MUST carry a boolean `hasOverdue` per list item, with up to five recent or 20 search items. The customer record remains valid without the flag. Recent list data MUST remain isolated across sessions.

#### Scenario: Show the five customers in server order

- **WHEN** MANAGER opens the list with no search and the recent endpoint returns five customers, one with `hasOverdue: true`
- **THEN** one authorized recent request is sent without a text search, and the five cards appear in order under `Recentes` with seller names
- **AND** only the flagged card shows `Títulos vencidos` beside its status in the same cell

#### Scenario: Role-specific presentation preserves the server list

- **WHEN** SELLER or FINANCE receives a recent list
- **THEN** every item is shown in server order, including any item whose seller name differs from the signed-in seller's name
- **AND** SELLER cards omit the seller name, FINANCE cards include it, and each company name links to `/clientes/<code>`

#### Scenario: Loading and empty recent list

- **WHEN** a recent request is pending and then returns an empty list
- **THEN** the section shows `Carregando…` while pending and then `Nenhum cliente recente. Busque um cliente pelo nome, código ou CNPJ.`

#### Scenario: Unavailable recent list

- **WHEN** a recent request fails
- **THEN** its section shows `Não foi possível carregar os dados.` with `Tentar novamente`, and search remains usable
- **AND** a successful retry displays the returned list

#### Scenario: Invalid list responses

- **WHEN** a recent or search item has a missing or non-boolean `hasOverdue`, or a recent response carries six items
- **THEN** the affected list shows its error state with no partial cards and sends no automatic retry for the invalid response
- **AND** a valid customer record without `hasOverdue` can still be opened

#### Scenario: Recent authorization and retry

- **WHEN** the recent read returns 401, 403 or 404
- **THEN** it is not automatically retried
- **WHEN** ADMIN opens `/clientes`
- **THEN** no request is sent to the recent endpoint

#### Scenario: Recent lists follow the active session

- **WHEN** user A loads recent customers and signs out, then user B signs in and opens the list with an empty field
- **THEN** the portal makes a new authorized request and only B's recent response can appear

#### Scenario: Keyboard and screen widths

- **WHEN** a sample seller opens the list and then searches `pit` in light and dark at 390 and 1280 pixels
- **THEN** the Pitanga badge is present before and after typing, the first recent link is keyboard-reachable, neither state scrolls horizontally, and automated accessibility checks report no violations

### Requirement: Results show customer identity without credit

The portal SHALL show each search result and recent customer as a card with the company name linking to `/clientes/<code>`, code, masked CNPJ, city/state and status. The seller SHALL appear for MANAGER and FINANCE and be hidden for SELLER. Real portfolio filtering MUST remain the server's responsibility. The lists MUST NOT display credit amounts. Both lists SHALL show the text and glyph of the `Títulos vencidos` badge beside the status in the same cell only when the corresponding response item has `hasOverdue: true`.

#### Scenario: Matching cards

- **WHEN** an authenticated search returns two customers
- **THEN** two cards show their received identity and status, each with a company-name link to its record, without any credit limit or `R$` value
- **AND** sellers appear only for MANAGER and FINANCE

#### Scenario: Empty and capped results

- **WHEN** a search returns no customers
- **THEN** `Nenhum cliente encontrado na sua busca.` appears
- **AND** 20 results show `Mostrando os 20 primeiros. Refine a busca.`, while 19 do not

#### Scenario: Server-provided overdue badges in search

- **WHEN** the user types `pit` and the search returns an active customer and a blocked customer flagged with `hasOverdue: true` and a third customer with `hasOverdue: false`
- **THEN** the recent section is hidden and the first two cards show both their own status and `Títulos vencidos` together
- **AND** the third card shows only its status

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
- **AND** every one of these failures keeps `Ficha do cliente` as the sole page heading and the `Voltar para Clientes` link, which returns to `/clientes`

#### Scenario: Heading and way back while loading

- **WHEN** a record is still loading and then answers successfully
- **THEN** while loading, `Ficha do cliente` is the sole page heading and the `Voltar para Clientes` link is present
- **AND** once shown, the company name is the sole page heading and there is still exactly one `Voltar para Clientes` link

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

### Requirement: Display server credit and civil dates exactly

A loaded record SHALL show the company name as the sole page heading, status outside that heading, `C… · CNPJ …`, and `Segmento`, `Cidade/UF`, `Vendedor` and `Status`. When the record has at least one overdue receivable, a `Títulos vencidos` badge with text and the restriction glyph SHALL appear beside the status badge; it SHALL be absent otherwise. The `Voltar para Clientes` link SHALL point to `/clientes` and bring back the search the user came from through history state, or an empty search when the record was not opened from a search, and MUST be present once while the record is loading, after it fails and when it is shown. While the record is loading or after it fails, the sole page heading SHALL be `Ficha do cliente`. `Limite disponível` SHALL show `Limite de crédito`, `− Em aberto`, `− Vencido`, `= Disponível` in that order, with the available figure most prominent. Above those rows, a decorative bar hidden from assistive technology SHALL divide the limit among the open, overdue and available amounts. A zero or negative amount SHALL take no part of the bar, which MUST stay inside its card whatever the amounts are. The page SHALL show `Cadastro · situação em dd/mm` with the day the record refers to, or the current day in Recife until it is known. The portal MUST display received available cents without recomputing them. Currency SHALL be Brazilian reais, with a typographic minus for negatives. Civil dates SHALL retain the received calendar day. Money, CNPJ, codes and title numbers SHALL use tabular numerals. A loaded full record SHALL offer an `Atualizar` action to every role that can open it; a former seller's record SHALL NOT offer it, because the API refuses that refresh. When a refresh or its `503` answers a former seller's record, the page SHALL show that record. A loaded record, when it carries a data time, SHALL show `Dados de DD/MM às HHhMM` in Recife time; without one it SHALL show no time line.

#### Scenario: Customer credit and overdue title

- **WHEN** a record has credit 5000000, open 1800000, overdue 600000 and available 2600000 cents, and a title 12 days overdue for 600000 cents
- **THEN** its identity and all four credit rows show the received data, respectively `R$ 50.000,00`, `R$ 18.000,00`, `R$ 6.000,00`, `R$ 26.000,00`
- **AND** the overdue table has `Título`, `Vencimento`, `Dias de atraso`, `Valor` headers and shows the title number, formatted date, `12 dias` and `R$ 6.000,00`
- **AND** the back link returns to the list

#### Scenario: Overdue badge beside the status

- **WHEN** an active record has one or more overdue receivables
- **THEN** the `Ativo` badge and a `Títulos vencidos` badge appear side by side after the company name, each with text and its own glyph
- **WHEN** the record has no overdue receivables
- **THEN** only the status badge appears

#### Scenario: Back link without a search

- **WHEN** a user opens `/clientes/<code>` directly
- **THEN** `Voltar para Clientes` points to `/clientes` and following it shows an empty search

#### Scenario: Available figure is never recalculated

- **WHEN** the same record instead reports available cents of 1 or -50000
- **THEN** the available row shows respectively `R$ 0,01` or `−R$ 500,00`, regardless of the other amounts

#### Scenario: Credit bar

- **WHEN** a record has credit 5000000, open 1800000, overdue 600000 and available 2600000 cents
- **THEN** the bar has three parts in this order, open, overdue and available, proportional to 18, 6 and 26
- **WHEN** the available amount is negative, or an amount is zero
- **THEN** the bar has no part for it and the others keep their proportions
- **WHEN** the limit and every amount are zero
- **THEN** the bar is empty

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

### Requirement: New orders remain unavailable with every reason

The `+ Novo pedido` action MUST remain keyboard-focusable. When eligibility reasons exist, it MUST be unavailable and activation MUST NOT navigate or send a request. An unavailable action SHALL look unavailable: it MUST NOT keep the filled primary color, SHALL use a muted surface and text with at least 4.5:1 contrast in light and dark color schemes, and SHALL show no hover change. Every reason SHALL appear on its own line, right below the action, in received order: `Novo pedido indisponível: o cliente tem títulos vencidos.`, `Novo pedido indisponível: cliente Bloqueado no ERP.`, `Novo pedido indisponível: cliente Inativo no ERP.`. When a SELLER has an eligible customer, the action SHALL create one draft and open it. Other roles SHALL NOT create a draft from the record.

#### Scenario: Individual and combined restrictions

- **WHEN** a consistent record has overdue titles, blocked status, inactive status, or both overdue titles and blocked status
- **THEN** the action exposes `aria-disabled="true"`, stays focusable and has no effect when activated
- **AND** all corresponding restriction messages are simultaneously visible in the received order and form its accessible description

#### Scenario: Unavailable action looks unavailable

- **WHEN** a SELLER opens a record whose customer has overdue titles
- **THEN** `+ Novo pedido` is shown without the filled primary color, in the muted unavailable style, with the reason right below it

#### Scenario: Eligible customer still awaits order assembly

- **WHEN** a SELLER sees an active customer with no overdue title, allowed orders and no reasons
- **THEN** the action is available, stays keyboard-focusable and creates one draft on activation instead of showing a release-date explanation

#### Scenario: Other roles cannot start an order

- **WHEN** a MANAGER or FINANCE user views an eligible customer
- **THEN** the record offers no active order creation and makes no order request

#### Scenario: Inconsistent eligibility is rejected

- **WHEN** an answer allows orders for a blocked customer, marks an active customer inactive in its reasons, omits the overdue reason despite an overdue title, or allows orders despite nonempty reasons
- **THEN** it shows only the generic error, without figures or an available order action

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

### Requirement: Invented examples are explicit and deterministic

The default customer source SHALL remain `example` for unrelated customer views; only `example` and `api` SHALL be accepted as `VITE_CUSTOMER_LOOKUP_SOURCE` build settings. In the seller's order flow, customer reads MUST use the API whenever `VITE_ORDERS_SOURCE` is `api`, including when the customer setting says `example`. Example customer records SHALL appear only when both settings are `example`. Every example list and record SHALL show `Dados de exemplo · os números reais entram quando o servidor estiver pronto` as a note and SHALL send no customer API request. API mode MUST hide the note and MUST never fall back to sample data. The recent example lists SHALL follow a fixed order for each role. Example list items SHALL report overdue status from their sample records. Examples SHALL satisfy the real contract, contain no customer/seller identities from the supplied client material, and behave like the server's matching and portfolio rules. Every sample record SHALL carry a data time. Refreshing a permitted sample SHALL succeed without any request, with the current time as both its data time and refresh time; refreshing an unknown code or, for a SELLER, a sample outside the portfolio SHALL fail with 404.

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

#### Scenario: Deterministic recent examples

- **WHEN** recent customers are opened in example mode
- **THEN** SELLER sees `EX-C-9001` through `EX-C-9005` in order, and MANAGER and FINANCE see `EX-C-9999` followed by `EX-C-9001` through `EX-C-9004`
- **AND** `Obras Pitanga Ltda` has the overdue badge in both recent and search results, the example note is visible, and no customer API request is made

#### Scenario: Refreshing a sample

- **WHEN** a permitted sample record is refreshed
- **THEN** it answers the sample with the current time and no customer API request is made
- **AND** an unknown code and, for a SELLER, `EX-C-9999` are both refused with 404

### Requirement: Customer views remain readable and operable

The portal SHALL communicate Ativo, Bloqueado and Inativo with text and a distinct glyph, never color alone or blue. Customer views SHALL use the existing semantic visual vocabulary until the separate v2 migration, remain operable by keyboard, and fit 390 px and 1280 px in light and dark schemes without horizontal scrolling.

#### Scenario: Status and action semantics

- **WHEN** active, warning and blocked states appear
- **THEN** each has a text label and a different glyph, with no palette-based status color
- **AND** an unavailable action remains focusable, announces unavailability and ignores activation, while an available shared action responds once

#### Scenario: Narrow and wide customer views

- **WHEN** the results and a record with a long company name and overdue title open at 390 px and 1280 px in each color scheme
- **THEN** neither view scrolls horizontally, keyboard navigation reaches the result link and order explanation, and WCAG 2 A/AA and 2.1 A/AA automated accessibility checks report no violations
- **AND** all eight page/width/scheme combinations have screenshots

### Requirement: Search permitted customers and restore the search from the tab history

The portal SHALL search by name, code or CNPJ after 300 ms without another keystroke and only for trimmed text of at least two characters. The input MUST have an accessible label, accept at most 100 characters, and show `Buscar por nome, código ou CNPJ (com ou sem pontuação)` as its placeholder. Search text MUST NOT enter the URL or browser storage. The typed text SHALL be kept only in the state of the list's current history entry, replacing that entry instead of adding one per keystroke and cleared when the field is emptied, so it never appears in the address or in a copied link. The browser may bring that state back when it restores a closed tab or a previous session. Each entry SHALL carry the signed-in user's id, never the session token, and the portal SHALL ignore an entry's search, scroll position and opened customer (empty field with the current user’s recent list, no search request, and no restored position) when the id is missing or belongs to another user, both on the list and in a record's `Voltar para Clientes` link. Returning to that entry, or following a record's `Voltar para Clientes` link, SHALL fill the field with that text, limited to 100 characters, and search it. Opening a record from the results SHALL also keep, in that same history state, the page's scroll position and the opened customer's code. Returning to the list by `Voltar para Clientes` or by the browser back button SHALL, only after the current results are rendered, give the opened customer's link the focus and restore that scroll position, scrolling to the opened customer instead when no position is known or the position no longer shows it. A click that opens the record in a new tab or window SHALL keep the link's default behavior. A search text in the address SHALL be ignored. `Digite ao menos 2 caracteres para buscar.` SHALL appear only when the trimmed text has exactly one character and has not changed for 600 ms; it SHALL disappear as soon as the text is emptied or reaches two characters.

#### Scenario: Search sends the trimmed final text

- **WHEN** a signed-in user types `ab`, changes it to `abc` before 300 ms elapse, then waits 300 ms
- **THEN** exactly one customer request is sent with `search=abc`
- **AND** typing `  ab  ` sends `search=ab` after the same delay

#### Scenario: Short input never searches

- **WHEN** the field is empty or contains `a`, with or without surrounding spaces, including after clearing a prior search or pressing Enter
- **THEN** no search request is made and the page does not reload
- **AND** the recent section is visible for empty or whitespace-only text, while exactly one trimmed character hides all cards and triggers no recent or search request

#### Scenario: The short-search hint waits for a pause

- **WHEN** the user types `a` and waits less than 600 ms
- **THEN** `Digite ao menos 2 caracteres para buscar.` is absent
- **WHEN** the text stays `a` for 600 ms
- **THEN** the hint appears below the field
- **AND** it disappears at once when the user types a second character or empties the field, and it never appears for an empty field

#### Scenario: Input length is bounded

- **WHEN** a user types or pastes 100 characters
- **THEN** the input accepts them and no search request carries more than 100 characters

#### Scenario: Portfolio captions

- **WHEN** a SELLER, MANAGER or FINANCE user opens the list
- **THEN** `Cadastro · situação em dd/mm`, with the current day in Recife, is visible above the title
- **AND** `Busque um cliente para ver a ficha, o limite disponível e os títulos vencidos.` is visible under the title
- **AND** neither `Mostrando só a sua carteira.` nor `Clientes de todas as carteiras.` is shown

#### Scenario: Search shortcuts appear only with sample data

- **WHEN** the list opens with sample customers
- **THEN** shortcuts fill the field with a term found in the samples and search it
- **AND** with real customers no shortcut appears, so that no customer name is suggested

#### Scenario: The search survives opening a record

- **WHEN** a user searches `pitanga`, opens a result and returns with `Voltar para Clientes` or with the browser back button
- **THEN** the list address is exactly `/clientes`, the field shows `pitanga` and the results for `pitanga` are shown again
- **AND** the record URL is exactly `/clientes/<code>`

#### Scenario: The address never carries the search

- **WHEN** a user types `pitanga`, opens a result and returns with `Voltar para Clientes`
- **THEN** no address along the way contains `pitanga` or a search parameter
- **AND** opening `/clientes?busca=pitanga` leaves the field empty, shows the recent list and makes no search request

#### Scenario: Navigation stores only the customer code

- **WHEN** a user searches and opens a result
- **THEN** the list URL has no query string and the record URL is exactly `/clientes/<code>`
- **AND** local storage holds nothing but the menu and theme preferences, and session storage holds only the existing session token, with no customer or search data

#### Scenario: Typing does not pile up history entries

- **WHEN** a user types `pitanga` letter by letter on `/clientes`
- **THEN** a single browser back step leaves the customer list instead of stepping through each letter

#### Scenario: Returning puts the list back where it was

- **WHEN** a user searches `quila`, scrolls down to `Ateliê Quila 15 Ltda`, opens it and returns with `Voltar para Clientes` or with the browser back button
- **THEN** once the results are shown the page is at the same scroll position, the `Ateliê Quila 15 Ltda` link has focus and is visible, and the address is exactly `/clientes`
- **AND** the position is restored once: typing in the field afterwards does not scroll back to it
- **AND** local and session storage hold no position, search or customer data

#### Scenario: No known position

- **WHEN** the history entry holds the search and the opened customer but no valid scroll position
- **THEN** the opened customer's link gets focus and the page scrolls to it
- **AND** an invalid position or code in the history state is ignored

#### Scenario: The next user never gets the previous user's search

- **WHEN** user A searches `pitanga`, opens a result and signs out, then user B signs in in the same tab and uses the browser back button until the customer list
- **THEN** the field is empty, B’s recent list is shown, no search request carries `pitanga` and no scroll position is restored
- **AND** a history entry without a user id, or with another user's id, is treated the same way

#### Scenario: Remembered search takes precedence

- **WHEN** the list opens with a valid remembered search of at least two trimmed characters for the signed-in user
- **THEN** the field shows the remembered search and its results load without requesting recent customers

#### Scenario: Return from a recent customer record

- **WHEN** a user opens a recent card and returns by `← Clientes` or browser back
- **THEN** the address is exactly `/clientes`, the field is empty and the recent list is visible
- **AND** browser storage has no added search, customer or position data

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
