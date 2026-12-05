## Purpose

Give authenticated portal users access to the orders they can track, including status history and current credit when available.

## ADDED Requirements

### Requirement: List and filter visible orders

The portal SHALL show orders in server order with customer, Recife date and time, total in reais, Portuguese status, and ERP number or an accessible missing-number label. For MANAGER and FINANCE it SHALL also show a `Vendedor` column with each order's seller code; a seller's own list SHALL NOT. Each customer name SHALL be a button named `Filtrar pedidos de {cliente}`, and a plain-text line above the rows SHALL read `Escolha o nome de um cliente para ver só os pedidos dele.` only while rows are shown. It SHALL preserve the list URL when returning from detail. With API orders, Meus pedidos SHALL show the seller, at its top and as plain text, that drafts are saved but not yet sent to DistriLux and must go through the usual channel; MANAGER, FINANCE and example orders SHALL NOT show it.

#### Scenario: T01 Seller opens the list

- **WHEN** a seller opens the list with a sent order followed by an order awaiting finance
- **THEN** Meus pedidos shows both in that order with their date, total, status and ERP number availability

#### Scenario: T01 Drafts are not sent yet

- **WHEN** a seller opens Meus pedidos with API orders
- **THEN** `Este rascunho fica salvo, mas ainda não é enviado à DistriLux: o envio pelo portal entra na próxima versão. Envie o pedido pelo canal de sempre.` appears above the filters
- **WHEN** a manager or finance user opens Pedidos, or the orders are examples
- **THEN** that notice is absent

#### Scenario: T01 Seller column for teams

- **WHEN** a manager or finance user opens Pedidos
- **THEN** each row shows its seller code under a `Vendedor` column
- **WHEN** a seller opens Meus pedidos
- **THEN** there is no `Vendedor` column

#### Scenario: T01 Customer names filter

- **WHEN** the list shows rows
- **THEN** each customer name is announced as `Filtrar pedidos de {cliente}` and the line explaining that choosing a name filters the list appears above the rows
- **WHEN** the list has no rows
- **THEN** that line is absent

#### Scenario: T02 All order statuses

- **WHEN** an order status is displayed
- **THEN** its Portuguese label and semantic glyph and tone match the eight S2-09 statuses

#### Scenario: T03 Page navigation and return

- **WHEN** a user navigates among three pages and opens an order
- **THEN** the request and URL follow the selected page, edge controls are disabled, and the detail back link restores the list URL

#### Scenario: T04 Team filters

- **WHEN** a manager or finance user applies seller and status, then selects a customer by search or from a row
- **THEN** Pedidos sends the exact filters with page one, and clearing filters removes them

#### Scenario: T05 Customer source

- **WHEN** orders use the API even though the customer setting is example
- **THEN** order customer search uses the API
- **WHEN** orders use examples
- **THEN** search and order filtering use examples with zero HTTP requests

#### Scenario: T06 Invalid seller URL

- **WHEN** a seller opens a URL with seller, invalid status, or invalid page
- **THEN** no seller control or seller parameter exists, invalid filters are omitted, and invalid pages become one

#### Scenario: T15 Seller suggestions

- **WHEN** a manager views results for multiple sellers and narrows the list
- **THEN** distinct suggestions from loaded pages remain available and exact free text outside the suggestions is accepted

#### Scenario: T16 Customer search failure

- **WHEN** search has one character or fails after a valid search
- **THEN** one character sends no request and failure displays the customer error while rows and status filtering remain usable

#### Scenario: T17 Seller filters

- **WHEN** a seller selects a customer by search or from a row and applies a status
- **THEN** the server receives customer, status and page one, and the returned matching rows replace the previous rows

### Requirement: Recover from list failures and empty results

The portal SHALL represent pending, empty, out-of-range, forbidden, and failed reads with their respective feedback and recovery controls.

#### Scenario: T07 Empty or out-of-range page

- **WHEN** no orders match or an out-of-range page is returned
- **THEN** the list offers clearing active filters or returning to the first page as applicable

#### Scenario: T07 Empty list says whether filters are active

- **WHEN** the list is empty on its first page with a customer, status, or seller filter active
- **THEN** it reads `Nenhum pedido com esses filtros.` and offers clearing the filters
- **WHEN** the list is empty on its first page with no filter
- **THEN** it reads `Nenhum pedido ainda`

#### Scenario: T08 Invalid or failed list response

- **WHEN** the response is invalid or the read fails
- **THEN** the portal hides rows and offers retry except for forbidden reads, which display the access message

#### Scenario: T08 and T11 ISO timestamp precision

- **WHEN** a valid offset ISO timestamp in the list or history supplies more than three fractional digits
- **THEN** the portal can display the timestamp at the normal Recife minute precision
- **WHEN** the timestamp cannot be interpreted as an instant
- **THEN** the portal handles it as an invalid response and offers retry

### Requirement: Read order detail with appropriate access

The portal SHALL show items, totals, status, and ordered history. Credit is shown only when provided and only while the order is `DRAFT`, `CREDIT_BLOCKED` or `AWAITING_FINANCE`. A seller with credit on a draft SHALL see the existing editor followed by the draft's status history.

#### Scenario: T09 Status history

- **WHEN** a visible order includes status changes
- **THEN** each entry displays the transition, actor name or role, Recife timestamp, and any nonblank note in server order

#### Scenario: T10 Current credit

- **WHEN** a visible order includes credit
- **THEN** available credit and positive excess appear in reais under Crédito do cliente hoje
- **WHEN** credit is null
- **THEN** the credit block is absent
- **WHEN** an order with credit is in any of the eight statuses
- **THEN** the credit block appears only for `DRAFT`, `CREDIT_BLOCKED` and `AWAITING_FINANCE`

#### Scenario: T11 Access and schema errors

- **WHEN** visitors or administrators open either orders route
- **THEN** no order request is sent
- **WHEN** detail returns 400 or 404
- **THEN** Pedido não encontrado appears without order data
- **WHEN** the detail response is invalid
- **THEN** a retry is offered
- **WHEN** list and detail are read
- **THEN** order data is absent from localStorage

#### Scenario: T12 Draft access and history on write

- **WHEN** a seller with credit opens a draft
- **THEN** the editor appears with the draft's status history, including who created it and when
- **WHEN** a seller with credit opens a draft and replaces its items
- **THEN** the editor keeps working and the confirmed order retains its history
- **WHEN** a manager, finance user, or seller with null credit opens a draft
- **THEN** the read-only detail opens without product searches or writes

#### Scenario: T13 Fresh reads and editor conflict

- **WHEN** URL filters change or a route is reopened
- **THEN** the fields and results track the URL, obsolete responses cannot replace current rows, and cached content waits for the fresh read
- **WHEN** a user changes status or seller without applying them and then chooses a customer by search or from a row, or changes page
- **THEN** the unapplied status and seller keep their values while the fields the user did not change follow the URL
- **WHEN** an open editor receives an order-not-draft conflict
- **THEN** the conflict message and the order history are visible

#### Scenario: T14 Keyboard and accessibility

- **WHEN** a seller or manager uses the example list, filters, and detail at phone and desktop widths in either theme
- **THEN** the user can tab from the filter form to the results and back from the detail, applying filters retains focus, and selecting a customer or changing pages moves focus to the next relevant control or region
- **AND** the page does not scroll horizontally, and axe reports no WCAG 2.0 or 2.1 A/AA violations
