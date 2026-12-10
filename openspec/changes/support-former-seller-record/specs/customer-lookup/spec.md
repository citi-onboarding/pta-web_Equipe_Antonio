## MODIFIED Requirements

### Requirement: Display server credit and civil dates exactly

A loaded FULL record SHALL show the company name as the sole page heading, status outside that heading, `C… · CNPJ …`, and `Segmento`, `Cidade/UF`, `Vendedor` and `Status`. When the FULL record has at least one overdue receivable, a `Títulos vencidos` badge with text and the restriction glyph SHALL appear beside the status badge; it SHALL be absent otherwise. The `Voltar para Clientes` link SHALL point to `/clientes` and bring back the search the user came from through history state, or an empty search when the record was not opened from a search, and MUST be present once while the record is loading, after it fails and when it is shown. While the record is loading or after it fails, the sole page heading SHALL be `Ficha do cliente`. For FULL access, `Limite disponível` SHALL show `Limite de crédito`, `− Em aberto`, `− Vencido`, `= Disponível` in that order, with the available figure most prominent. Above those rows, a decorative bar hidden from assistive technology SHALL divide the limit among the open, overdue and available amounts. A zero or negative amount SHALL take no part of the bar, which MUST stay inside its card whatever the amounts are. The page SHALL show `Cadastro · situação em dd/mm` with the day the record refers to, or the current day in Recife until it is known. The portal MUST display received available cents without recomputing them. Currency SHALL be Brazilian reais, with a typographic minus for negatives. Civil dates SHALL retain the received calendar day. Money, CNPJ, codes and title numbers SHALL use tabular numerals. A FORMER_SELLER record SHALL show the same identity and server civil dates but MUST NOT show the credit or overdue sections. A loaded full record SHALL offer an `Atualizar` action to every role that can open it; a former seller's record SHALL NOT offer it, because the API refuses that refresh. When a refresh or its `503` answers a former seller's record, the page SHALL show that record. A loaded record, when it carries a data time, SHALL show `Dados de DD/MM às HHhMM` in Recife time; without one it SHALL show no time line.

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

### Requirement: Real reads preserve the customer contract

Real customer reads SHALL use the protected portal API with the session Bearer token, encoded search parameters and encoded record codes. Responses MUST satisfy the supplied S2-21 contract: a search envelope of at most 20 summaries; statuses ATIVO, BLOQUEADO or INATIVO; an `access` discriminator and title list; integer cents and civil dates in YYYY-MM-DD. FULL MUST require identity, four credit amounts, overdue title list, eligibility and as-of date. FORMER_SELLER MUST require the same identity and as-of date, titles only from the period served, and null for all six credit, overdue and eligibility fields. Each title MUST carry integer number and amount, issue and due dates, and a nullable paid date. In FULL, eligibility reasons MUST be ordered OVERDUE_RECEIVABLES, CUSTOMER_BLOCKED, CUSTOMER_INACTIVE and match the overdue title list/status exactly, with allowed true exactly when reasons are empty. Reads MUST respect cancellation. Invalid responses MUST expose no partial data. Automatic retries SHALL be absent for 400, 401, 403, 404 and invalid contracts, and limited to one for other failures. Both access variants MUST also require `dataAsOf`, null or a date-time with `Z` or an offset and at most three fraction digits.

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

#### Scenario: Both access variants and invalid responses

- **WHEN** the API returns a complete FULL or FORMER_SELLER record
- **THEN** the portal accepts only the matching shape, preserving returned cents and dates
- **AND** a missing access mode, FULL with null credit, FORMER_SELLER with a non-null sensitive field, or a malformed title shows the generic retry error without record data

#### Scenario: Data time in the contract

- **WHEN** a record carries a null `dataAsOf` or a date-time with offset
- **THEN** it is accepted and its time can be displayed
- **AND** a record with a missing or date-only `dataAsOf`, or with more than three fraction digits, shows the generic error

### Requirement: Invented examples are explicit and deterministic

The default customer source SHALL remain `example` for unrelated customer views; only `example` and `api` SHALL be accepted as `VITE_CUSTOMER_LOOKUP_SOURCE` build settings. In the seller's order flow, customer reads MUST use the API whenever `VITE_ORDERS_SOURCE` is `api`, including when the customer setting says `example`. Example customer records SHALL appear only when both settings are `example`. Every example list and record SHALL show `Dados de exemplo · os números reais entram quando o servidor estiver pronto` as a note and SHALL send no customer API request. API mode MUST hide the note and MUST never fall back to sample data. The recent example lists SHALL follow a fixed order for each role. Example list items SHALL report overdue status from their sample records; a former seller's sample record SHALL report none. Examples SHALL satisfy the real contract, contain no customer/seller identities from the supplied client material, and behave like the server's matching and current/former portfolio rules. Every FULL example MUST derive its credit from its own titles as the server does: open cents SHALL equal the sum of unpaid titles due on or after `asOf`, overdue cents SHALL equal the sum of unpaid titles due before `asOf`, the overdue receivables SHALL be exactly those overdue titles, and titles SHALL be ordered by issue date and title number, newest first. Example dates, including the transfer date, SHALL be relative to the Recife day so that these rules hold on any day. Every sample record SHALL carry a data time. Refreshing a permitted sample SHALL succeed without any request, with the current time as both its data time and refresh time; refreshing an unknown code or, for a SELLER, a sample outside the portfolio SHALL fail with 404.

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
- **AND** SELLER cannot find customers never served, opening foreign sample `EX-C-9999` returns 403, unknown codes return 404, and MANAGER and FINANCE can view all sample portfolios

#### Scenario: Samples remain current in Recife

- **WHEN** samples are read at `2026-11-30T02:30:00Z` and `2026-11-30T03:30:00Z`
- **THEN** their as-of dates follow Recife's respective days `2026-11-29` and `2026-11-30`, with Pitanga's overdue title dated twelve days earlier and marked `12 dias`
- **AND** all samples satisfy the real contract, including blocked, inactive, blocked-with-overdue, active-without-titles and negative-available-credit cases

#### Scenario: Sample identity provenance

- **WHEN** every sample company name, seller name, distinctive name word, CNPJ digit sequence and code is compared against the supplied commercial spreadsheets, titles CSV, order PDFs and contract PDFs
- **THEN** there are zero occurrences and that result is recorded with the delivered change evidence

#### Scenario: Invented transfer

- **WHEN** the example SELLER searches and opens an invented customer transferred to another seller
- **THEN** search includes the customer and its record is FORMER_SELLER with only titles issued during the former seller's service
- **AND** MANAGER and FINANCE receive FULL with all invented titles, newest first, including one issued after transfer

#### Scenario: Sample credit agrees with sample titles

- **WHEN** every FULL sample is read on `2026-11-29`, `2026-12-08` and `2026-12-22`
- **THEN** each sample's open cents equal its unpaid titles due on or after `asOf`, its overdue cents equal its unpaid titles due before `asOf`, and its overdue receivables are exactly those overdue titles
- **AND** at least one FULL sample has no titles and no open cents, and the transferred sample keeps one title issued before the transfer and paid after it, and one unpaid title issued after it

#### Scenario: Administrator sample access

- **WHEN** an ADMIN searches or opens an example customer
- **THEN** the example source responds 403 without returning customer details

#### Scenario: Deterministic recent examples

- **WHEN** recent customers are opened in example mode
- **THEN** SELLER sees `EX-C-9001` through `EX-C-9005` in order, and MANAGER and FINANCE see `EX-C-9999` followed by `EX-C-9001` through `EX-C-9004`
- **AND** `Obras Pitanga Ltda` has the overdue badge in both recent and search results, the example note is visible, and no customer API request is made

#### Scenario: Refreshing a sample

- **WHEN** a permitted sample record is refreshed
- **THEN** it answers the sample with the current time and no customer API request is made
- **AND** an unknown code and, for a SELLER, `EX-C-9999` are both refused with 404

## ADDED Requirements

### Requirement: Former sellers see only permitted history

A FORMER_SELLER record SHALL show the current seller and explain that the viewer sees only titles from the period they served. It MUST NOT show credit, overdue summary, order action or blocked-order notice. A 403 SHALL show `Você não tem acesso a este cliente.` without customer details.

#### Scenario: Former seller record

- **WHEN** a former seller opens an allowed record with paid and unpaid titles
- **THEN** the current seller and limited-history notice appear with only the returned titles, including a payment after transfer
- **AND** no credit, overdue summary, order action or blocked-order notice appears

#### Scenario: Never-served customer

- **WHEN** a seller opens a never-served customer and the server returns 403
- **THEN** the access-denied message appears without identity, titles or credit

### Requirement: Customer records list ERP titles

Every authorized record SHALL list each returned title's number, amount in reais, issue date, due date and status. A paid title SHALL say `Pago em` with its payment date; an unpaid title due strictly before server `asOf` SHALL say `Vencido`; another unpaid title SHALL say `Em aberto`. The portal SHALL retain the server's title order and show an empty state when no title is returned.

#### Scenario: Paid, open, overdue and due-today titles

- **WHEN** a record returns a paid title and unpaid titles due before, on and after `asOf`
- **THEN** statuses are respectively `Pago em` with the received date, `Vencido`, `Em aberto` and `Em aberto`, with cents shown in reais and civil dates unchanged

#### Scenario: No titles

- **WHEN** a record returns no titles
- **THEN** the title section announces that no titles are available

### Requirement: Blocked FULL records announce the reason at the top

A FULL record with `newOrder.allowed` false SHALL show a red status notice immediately below the header and before credit, with every received reason in contract order. The top notice SHALL say `Pedido bloqueado: <reason>` and the existing text below the order action SHALL remain `Novo pedido indisponível: <reason>`; their reason phrases MUST agree. The notice SHALL be absent when orders are allowed and for FORMER_SELLER records, regardless of viewer role.

#### Scenario: Blocked record for each role

- **WHEN** SELLER, MANAGER or FINANCE opens a FULL record with overdue, blocked or inactive reasons
- **THEN** each corresponding `Pedido bloqueado:` message appears before credit with the same reason phrase as the retained `Novo pedido indisponível:` message below the order action

#### Scenario: Allowed and former records

- **WHEN** a FULL record allows orders or a FORMER_SELLER record opens
- **THEN** no blocked-order notice appears
