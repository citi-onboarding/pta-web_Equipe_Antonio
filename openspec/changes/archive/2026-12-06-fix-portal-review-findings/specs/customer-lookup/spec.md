## MODIFIED Requirements

### Requirement: Search permitted customers and restore the search from the tab history

The portal SHALL search by name, code or CNPJ after 300 ms without another keystroke and only for trimmed text of at least two characters. The input MUST have an accessible label, accept at most 100 characters, and show `Buscar por nome, código ou CNPJ (com ou sem pontuação)` as its placeholder. Search text MUST NOT enter the URL or browser storage. The typed text SHALL be kept only in the state of the list's current history entry, replacing that entry instead of adding one per keystroke and cleared when the field is emptied, so it never appears in the address or in a copied link. The browser may bring that state back when it restores a closed tab or a previous session. Each entry SHALL carry the signed-in user's id, never the session token, and the portal SHALL ignore an entry's search, scroll position and opened customer (empty field, no customer request, nothing restored) when the id is missing or belongs to another user, both on the list and in a record's `← Clientes` link. Returning to that entry, or following a record's `← Clientes` link, SHALL fill the field with that text, limited to 100 characters, and search it. Opening a record from the results SHALL also keep, in that same history state, the page's scroll position and the opened customer's code. Returning to the list by `← Clientes` or by the browser back button SHALL, only after the current results are rendered, give the opened customer's link the focus and restore that scroll position, scrolling to the opened customer instead when no position is known or the position no longer shows it. A click that opens the record in a new tab or window SHALL keep the link's default behavior. A search text in the address SHALL be ignored. `Digite ao menos 2 caracteres para buscar.` SHALL appear only when the trimmed text has exactly one character and has not changed for 600 ms; it SHALL disappear as soon as the text is emptied or reaches two characters.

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

#### Scenario: Returning puts the list back where it was

- **WHEN** a user searches `quila`, scrolls down to `Ateliê Quila 15 Ltda`, opens it and returns with `← Clientes` or with the browser back button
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
