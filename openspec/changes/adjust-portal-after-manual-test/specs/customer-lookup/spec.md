## RENAMED Requirements

- FROM: `### Requirement: Search permitted customers without persisting search text`
- TO: `### Requirement: Search permitted customers and restore the search from the tab history`

## MODIFIED Requirements

### Requirement: Search permitted customers and restore the search from the tab history

The portal SHALL search by name, code or CNPJ after 300 ms without another keystroke and only for trimmed text of at least two characters. The input MUST have an accessible label, accept at most 100 characters, and show `Buscar por nome, código ou CNPJ (com ou sem pontuação)` as its placeholder. Search text MUST NOT enter the URL or browser storage. The typed text SHALL be kept only in the state of the list's current history entry, replacing that entry instead of adding one per keystroke and cleared when the field is emptied, so it never appears in the address or in a copied link and goes away when the tab is closed. Returning to that entry, or following a record's `← Clientes` link, SHALL fill the field with that text, limited to 100 characters, and search it. A search text in the address SHALL be ignored. `Digite ao menos 2 caracteres para buscar.` SHALL appear only when the trimmed text has exactly one character and has not changed for 600 ms; it SHALL disappear as soon as the text is emptied or reaches two characters.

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

- **WHEN** a SELLER opens the list
- **THEN** `Mostrando só a sua carteira.` is visible
- **AND** MANAGER and FINANCE instead see `Clientes de todas as carteiras.`

#### Scenario: The search survives opening a record

- **WHEN** a user searches `pitanga`, opens a result and returns with `← Clientes` or with the browser back button
- **THEN** the list address is exactly `/clientes`, the field shows `pitanga` and the results for `pitanga` are shown again
- **AND** the record URL is exactly `/clientes/<code>`

#### Scenario: The address never carries the search

- **WHEN** a user types `pitanga`, opens a result and returns with `← Clientes`
- **THEN** no address along the way contains `pitanga` or a search parameter
- **AND** opening `/clientes?busca=pitanga` leaves the field empty and makes no customer request

#### Scenario: Navigation stores only the customer code

- **WHEN** a user searches and opens a result
- **THEN** the list URL has no query string and the record URL is exactly `/clientes/<code>`
- **AND** local storage is empty and session storage holds only the existing session token, with no customer or search data

#### Scenario: Typing does not pile up history entries

- **WHEN** a user types `pitanga` letter by letter on `/clientes`
- **THEN** a single browser back step leaves the customer list instead of stepping through each letter

### Requirement: Display server credit and civil dates exactly

A loaded record SHALL show the company name as the sole page heading, status outside that heading, `C… · CNPJ …`, and `Segmento`, `Cidade/UF`, `Vendedor` and `Status`. When the record has at least one overdue receivable, a `Títulos vencidos` badge with text and the restriction glyph SHALL appear beside the status badge; it SHALL be absent otherwise. The `← Clientes` link SHALL point to `/clientes` and bring back the search the user came from through history state, or an empty search when the record was not opened from a search, and MUST be present once while the record is loading, after it fails and when it is shown. While the record is loading or after it fails, the sole page heading SHALL be `Ficha do cliente`. `Limite disponível` SHALL show `Limite de crédito`, `− Em aberto`, `− Vencido`, `= Disponível` in that order, with the available figure most prominent. The portal MUST display received available cents without recomputing them. Currency SHALL be Brazilian reais, with a typographic minus for negatives. Civil dates SHALL retain the received calendar day. Money, CNPJ, codes and title numbers SHALL use tabular numerals.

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
