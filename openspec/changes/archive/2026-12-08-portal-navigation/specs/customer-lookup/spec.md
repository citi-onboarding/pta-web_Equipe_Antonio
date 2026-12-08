## MODIFIED Requirements

### Requirement: Current search and read failures take precedence

The portal SHALL show `Carregando…` while awaiting a requested answer, except while a newer customer search is pending after a successful one: it SHALL then keep the last successful results, mark that list as busy and show the status `Atualizando…` until the new answer arrives. The 20-result notice applies to the results on screen. Text shorter than two characters MUST remove those results, and results removed by a failure MUST NOT come back. An abandoned search's late answer SHALL never be shown. A failure MUST hide prior figures/results and show `Não foi possível carregar os dados.` with `Tentar novamente`, except the record's specific 400, 403 and 404 messages. Failures MUST NOT fall back to examples.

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

### Requirement: Display server credit and civil dates exactly

A loaded record SHALL show the company name as the sole page heading, status outside that heading, `C… · CNPJ …`, and `Segmento`, `Cidade/UF`, `Vendedor` and `Status`. When the record has at least one overdue receivable, a `Títulos vencidos` badge with text and the restriction glyph SHALL appear beside the status badge; it SHALL be absent otherwise. The `Voltar para Clientes` link SHALL point to `/clientes` and bring back the search the user came from through history state, or an empty search when the record was not opened from a search, and MUST be present once while the record is loading, after it fails and when it is shown. While the record is loading or after it fails, the sole page heading SHALL be `Ficha do cliente`. `Limite disponível` SHALL show `Limite de crédito`, `− Em aberto`, `− Vencido`, `= Disponível` in that order, with the available figure most prominent. Above those rows, a decorative bar hidden from assistive technology SHALL divide the limit among the open, overdue and available amounts. A zero or negative amount SHALL take no part of the bar, which MUST stay inside its card whatever the amounts are. The page SHALL show `Cadastro · situação em dd/mm` with the day the record refers to, or the current day in Recife until it is known. The portal MUST display received available cents without recomputing them. Currency SHALL be Brazilian reais, with a typographic minus for negatives. Civil dates SHALL retain the received calendar day. Money, CNPJ, codes and title numbers SHALL use tabular numerals.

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

### Requirement: Search permitted customers and restore the search from the tab history

The portal SHALL search by name, code or CNPJ after 300 ms without another keystroke and only for trimmed text of at least two characters. The input MUST have an accessible label, accept at most 100 characters, and show `Buscar por nome, código ou CNPJ (com ou sem pontuação)` as its placeholder. Search text MUST NOT enter the URL or browser storage. The typed text SHALL be kept only in the state of the list's current history entry, replacing that entry instead of adding one per keystroke and cleared when the field is emptied, so it never appears in the address or in a copied link. The browser may bring that state back when it restores a closed tab or a previous session. Each entry SHALL carry the signed-in user's id, never the session token, and the portal SHALL ignore an entry's search, scroll position and opened customer (empty field, no customer request, nothing restored) when the id is missing or belongs to another user, both on the list and in a record's `Voltar para Clientes` link. Returning to that entry, or following a record's `Voltar para Clientes` link, SHALL fill the field with that text, limited to 100 characters, and search it. Opening a record from the results SHALL also keep, in that same history state, the page's scroll position and the opened customer's code. Returning to the list by `Voltar para Clientes` or by the browser back button SHALL, only after the current results are rendered, give the opened customer's link the focus and restore that scroll position, scrolling to the opened customer instead when no position is known or the position no longer shows it. A click that opens the record in a new tab or window SHALL keep the link's default behavior. A search text in the address SHALL be ignored. `Digite ao menos 2 caracteres para buscar.` SHALL appear only when the trimmed text has exactly one character and has not changed for 600 ms; it SHALL disappear as soon as the text is emptied or reaches two characters.

#### Scenario: Search sends the trimmed final text

- **WHEN** a signed-in user types `ab`, changes it to `abc` before 300 ms elapse, then waits 300 ms
- **THEN** exactly one customer request is sent with `search=abc`
- **AND** typing `  ab  ` sends `search=ab` after the same delay

#### Scenario: Short input never searches

- **WHEN** the field is empty or contains `a`, with or without surrounding spaces, including after clearing a prior search or pressing Enter
- **THEN** no customer request is made and the page does not reload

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
- **AND** opening `/clientes?busca=pitanga` leaves the field empty and makes no customer request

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
- **THEN** the field is empty, no result of A is shown, no customer request carries `pitanga` and no scroll position is restored
- **AND** a history entry without a user id, or with another user's id, is treated the same way
