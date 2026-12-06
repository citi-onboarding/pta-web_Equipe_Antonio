# orders Specification

## Purpose

Lets a seller assemble and revisit an order draft with the server's products, prices and credit position before a separate submission flow, and gives authenticated portal users access to the orders they can track, including status history and current credit when available.

## Requirements

### Requirement: A seller starts and revisits a draft

The portal SHALL let a seller start one draft from an eligible customer record and open it at `/pedidos/:id`. It MUST read the saved draft from the server on a later visit. The route SHALL be unavailable to visitors and ADMIN without requesting order data. MANAGER and FINANCE SHALL be allowed to read visible orders. The editor SHALL be titled `Pedido em montagem` only while the order is a draft; an order in any other status SHALL be titled `Pedido`. An editor already open when the order leaves `DRAFT` SHALL show the notice that assembly has ended. A direct visit SHALL show the read-only detail.

#### Scenario: Start and revisit a draft

- **WHEN** a seller activates `+ Novo pedido` once for an eligible customer
- **THEN** one draft is created and its address opens
- **AND** opening that address after leaving or reloading restores the server-confirmed lines and figures

#### Scenario: Repeated activation while a draft is being created

- **WHEN** a seller activates `+ Novo pedido` again before the first creation answers
- **THEN** only one creation request is sent

#### Scenario: Server refuses a new draft

- **WHEN** creation answers 409 with type `customer-not-eligible`
- **THEN** the seller sees that the customer cannot get an order now, with no invitation to retry, and the customer record is read again to show its reasons

#### Scenario: Revisit shows only a fresh read

- **WHEN** a seller returns to a draft that is still in the browser cache
- **THEN** its details appear only after a new read answers, so a 403 or 404 never shows the cached order

#### Scenario: Order outside draft

- **WHEN** a seller opens an order whose status is not `DRAFT`, for instance `SENT`
- **THEN** the read-only detail is titled `Pedido` and the assembly notice is absent
- **WHEN** an open editor learns that the order has left `DRAFT`
- **THEN** the title is `Pedido` and `Este pedido não está mais em montagem.` appears

#### Scenario: Restricted route

- **WHEN** a visitor or ADMIN opens `/pedidos/:id`
- **THEN** no order request is sent and the existing sign-in or no-access view appears
- **WHEN** MANAGER or FINANCE opens a visible order at `/pedidos/:id`
- **THEN** the order is read and the read-only detail appears

### Requirement: Search products and edit quantities without sending prices

The portal SHALL search active products by a trimmed code or description of 2 to 100 characters and show code, description, unit and table price, with the table price as the most prominent figure of each result. `Digite ao menos 2 caracteres para buscar.` SHALL appear right below the product search field, and only when the trimmed text has exactly one character and has not changed for 600 ms; it SHALL disappear as soon as the text is emptied or reaches two characters. A seller SHALL be able to add, change and remove lines. Each result's add button SHALL read `Adicionar` with the product description in its accessible name; once the product is in the confirmed draft, the button SHALL read `Adicionado ✓` in the success tone, keep offering to add more, and a status message SHALL announce `<descrição> adicionado ao pedido.` after each confirmed add, including the same product added twice in a row. A line quantity SHALL be saved on its own 600 ms after the seller stops typing, or at once when the field loses focus, without a separate update button; only the latest typed quantity of a line SHALL be kept when edits overlap a save in progress. A line's quantity field SHALL show the confirmed quantity whenever the seller is not typing in it and no different quantity typed in it is still waiting to be saved, so a later change of that line by another path, such as an add from the search, always appears in the field. An invalid line quantity SHALL keep its message under that line's field, tied to the field, until the field becomes valid or returns to the confirmed quantity, even while other lines or adds are saved. A quantity MUST be an integer from 1 to 9,999; the same product MUST occupy one line with summed quantity; a draft MUST have at most 50 distinct lines. The browser MUST send only product codes and quantities, never price, subtotal, total or discount. The displayed line subtotals and total SHALL come from the confirmed order response and use reais formatting.

#### Scenario: Search and add a product

- **WHEN** a seller searches by code or description and chooses an active product with quantity 40
- **THEN** its code, description, unit and table price are shown; the confirmed order shows one line, subtotal and total in reais
- **AND** the replacement request carries product codes and quantities only

#### Scenario: Short product search hint sits under the search field

- **WHEN** the seller types one character in `Buscar produto` and pauses for 600 ms
- **THEN** `Digite ao menos 2 caracteres para buscar.` appears directly under that field, before the `Quantidade para adicionar` field
- **AND** it is absent while typing, for an empty field and for two or more characters

#### Scenario: Add button confirms the product

- **WHEN** a seller adds `Cabo de teste` and the replacement is confirmed
- **THEN** the button that read `Adicionar` reads `Adicionado ✓` in the success tone, its accessible name starts with `Adicionado` and names the product, and `Cabo de teste adicionado ao pedido.` is announced
- **AND** before the product is in the draft the button's visible text is `Adicionar` and its accessible name is `Adicionar Cabo de teste`

#### Scenario: Invalid and repeated quantities

- **WHEN** the seller enters 0, a fraction, more than 9,999, or adds a product whose summed quantity would exceed 9,999
- **THEN** the editor explains the error with `Informe uma quantidade inteira de 1 a 9.999.` or the summed-quantity message and does not replace the draft
- **AND** a valid repeated product increases the existing line quantity instead of creating a second line

#### Scenario: Fifty-line boundary

- **WHEN** a draft has 50 distinct products and the seller attempts to add a different product
- **THEN** `Um pedido tem até 50 itens` appears and no replacement is sent

#### Scenario: Repeated add while a replacement is saving

- **WHEN** a seller activates an add action again before the previous replacement answers
- **THEN** only one replacement request is sent

#### Scenario: Server refuses a change

- **WHEN** a replacement answers 409 with type `order-not-draft`, or 422 with type `product-not-available` or `quantity-too-large`
- **THEN** the message names the cause and every product code the server lists, and after 403, 404 or 409 the order is read again

#### Scenario: Change or remove a line

- **WHEN** a seller changes a valid quantity or removes a line
- **THEN** the complete replacement list is sent without prices and the confirmed draft updates

#### Scenario: A quantity saves on its own

- **WHEN** a seller types 12 in a line's quantity field and stops for 600 ms, or types 12 and leaves the field
- **THEN** one replacement with quantity 12 is sent, `Salvando pedido…` is announced while it is pending, and the line subtotal and the total follow the confirmed draft
- **AND** the line shows no update button

#### Scenario: Only the latest quantity is kept

- **WHEN** a seller types 5, pauses until a replacement for 5 is pending, and then types 7 in the same field
- **THEN** after the replacement for 5 answers, one more replacement with quantity 7 is sent, and the field keeps showing 7 while waiting

#### Scenario: An invalid quantity is not saved

- **WHEN** a seller empties a line's quantity field or types 0 and pauses or leaves the field
- **THEN** `Informe uma quantidade inteira de 1 a 9.999.` appears under that field and describes it, the field is marked invalid, the typed value stays for correction, and no replacement is sent

#### Scenario: An invalid quantity keeps its message while another line saves

- **WHEN** a seller types 0 in line A, leaves the field, and then changes line B's quantity
- **THEN** after line B's replacement is confirmed, line A still shows 0, is marked invalid and is described by `Informe uma quantidade inteira de 1 a 9.999.`
- **AND** typing a valid quantity in line A removes the message and the invalid mark

#### Scenario: An unchanged quantity follows a later add

- **WHEN** a line shows the confirmed quantity 3, the seller presses Enter in its field without changing it, and then adds 5 of the same product from the search
- **THEN** no replacement is sent for the Enter, one replacement with quantity 8 is sent for the add, and the field shows 8

#### Scenario: A quantity typed back during another save follows a later add

- **WHEN** a replacement for line B is pending and the seller types 4 and then 3 in line A, whose confirmed quantity is 3, either with Enter or by pausing
- **THEN** after line B's replacement is confirmed no replacement is sent for line A, and a later add of 5 of line A's product makes its field show 8
- **AND** a quantity typed in line A afterwards is saved as usual

#### Scenario: A quantity typed back while its own save is pending is kept

- **WHEN** a seller types 5 in a line whose confirmed quantity is 3, and types 3 again while the replacement for 5 is pending
- **THEN** the field keeps showing 3 when the replacement for 5 is confirmed, and one more replacement with quantity 3 is sent

#### Scenario: Each add is announced

- **WHEN** a seller adds `Cabo de teste` and, after it is confirmed, adds it again
- **THEN** the status region changes its content on each confirmed add and reads `Cabo de teste adicionado ao pedido.` both times

### Requirement: Show credit and review information beside the total

The portal SHALL show the confirmed total and current available credit together in reais. It SHALL warn when the order exceeds available credit, without making a credit or submission decision. An item marked by the server as needing review SHALL display `Para revisão`; no metre conversion SHALL be performed in the browser.

#### Scenario: Credit changes with the draft

- **WHEN** a confirmed replacement changes the total across the available amount
- **THEN** the total and available amount update together, with an over-limit warning above the limit and no warning at or below it

#### Scenario: Metre item

- **WHEN** the server returns a line with `needsReview` true
- **THEN** that line shows `Para revisão` and the received quantity and price stay unchanged

#### Scenario: Server decides the over-limit warning

- **WHEN** a confirmed order reports `credit.exceedsCents` above zero
- **THEN** the warning shows that amount, and no warning appears when it is zero

### Requirement: Errors do not expose or invent an order

Failed or malformed order reads MUST show no order details. Forbidden and missing drafts SHALL have distinct messages. An address whose id is not a valid order id, and a read the server refuses as invalid (400), SHALL show the missing-draft message without a retry action; an invalid id MUST NOT be requested. Other read failures SHALL have a retry action. A failed replacement MUST NOT claim unsaved changes were saved or retry the mutation automatically. A refused replacement SHALL preserve the last confirmed draft where access still allows it. After any failed replacement, every line quantity field SHALL show the confirmed quantity again; a quantity the editor rejects before writing SHALL stay in its field for correction. When a replacement has an uncertain outcome, another edit MUST wait for a confirmed read.

#### Scenario: Forbidden, missing and malformed reads

- **WHEN** a draft read returns 400, 403, 404, 500 or a successful response outside the contract
- **THEN** no private order fields appear; 403 shows the forbidden message, 400 and 404 show `Pedido não encontrado.` without a retry action, while 500 and malformed responses have a retry action

#### Scenario: Address with an invalid order id

- **WHEN** a seller opens `/pedidos/:id` with an id that is not a valid order id, such as `abc` or `products`
- **THEN** the title `Pedido` and `Pedido não encontrado.` appear without a retry action, and no order request is sent

#### Scenario: Older read answers after a confirmed replacement

- **WHEN** a draft read sent before a replacement answers after that replacement was confirmed
- **THEN** the confirmed replacement stays visible and the next replacement list still contains its lines

#### Scenario: Failed replacement

- **WHEN** a replacement returns 400, 409 or 422
- **THEN** the seller sees an error, the last confirmed draft remains and no automatic replacement retry occurs

#### Scenario: Quantity field after a refused replacement

- **WHEN** a seller changes a line from 40 to 60 and the server refuses the replacement, for instance with `product-not-available`
- **THEN** the error appears, the line's quantity field shows 40 again and its subtotal stays the one for 40
- **AND** when the seller then enters 0, the field keeps 0, `Informe uma quantidade inteira de 1 a 9.999.` appears and no replacement is sent

#### Scenario: Forbidden or missing draft during replacement

- **WHEN** a replacement returns 403 or 404
- **THEN** the editor immediately shows the corresponding message without any order details
- **AND** the details stay hidden while it reads the draft again

#### Scenario: Unconfirmed replacement

- **WHEN** a replacement fails without confirming whether the server saved it
- **THEN** the editor warns the seller, keeps the last confirmed draft visible while requesting the current draft, and rejects further edits until a read succeeds
- **AND** the next replacement uses the items returned by that read, preserving any change that the server saved

### Requirement: Explicit sample and API sources

`VITE_ORDERS_SOURCE` SHALL accept only `api` and `example` and default to `api`. API mode MUST use the protected portal API and validate every successful response; it MUST NOT fall back to examples. Example orders SHALL be used only when both `VITE_ORDERS_SOURCE` and `VITE_CUSTOMER_LOOKUP_SOURCE` are `example`; any other combination MUST use the API order source. Example mode SHALL show a sample notice, use invented data in the same contract shape and send no order or product HTTP requests. Example drafts are for demonstration and are not guaranteed to survive a closed tab. Until the portal submits orders, API mode SHALL tell the seller, as plain text and not as a note, `Este rascunho fica salvo, mas ainda não é enviado à DistriLux: o envio pelo portal entra na próxima versão. Envie o pedido pelo canal de sempre.` in the editor while the order is a draft and next to `+ Novo pedido` on the customer record; example mode, orders outside `DRAFT`, and MANAGER or FINANCE users SHALL NOT see it.

#### Scenario: Drafts are not sent yet

- **WHEN** a seller opens a customer record or a draft in API mode
- **THEN** the not-sent notice appears next to `+ Novo pedido` and in the draft editor
- **WHEN** the order is outside `DRAFT`, the source is `example`, or a manager or finance user opens the customer record
- **THEN** the not-sent notice is absent

#### Scenario: Source selection

- **WHEN** the build setting is absent, `api`, `example` or another value
- **THEN** absent and `api` use real reads, `example` shows the sample notice with no order or product HTTP requests, and another value prevents the portal from loading

#### Scenario: Sample orders require sample customers

- **WHEN** `VITE_ORDERS_SOURCE` is `example` and `VITE_CUSTOMER_LOOKUP_SOURCE` is `api`
- **THEN** the seller's customer reads and order drafts both use the API, and no sample order is created for a real customer

#### Scenario: API failure does not become a sample

- **WHEN** an API read or mutation fails
- **THEN** its error appears without any invented order replacing it

#### Scenario: Sample draft stays within the tab

- **WHEN** a seller leaves a sample draft and returns to it later in the same tab
- **THEN** the same sample draft is shown

### Requirement: Order editor remains usable across themes and widths

The editor SHALL have labelled controls, text alongside status colors, keyboard access and no horizontal scrolling at phone and desktop widths in light and dark color schemes. Each line's remove button SHALL read `Remover item`, and its accessible name SHALL start with that visible text and name the product: `Remover item: <descrição>`. While a save is in progress, the add and remove buttons SHALL keep their look, expose `aria-busy="true"`, ignore activation and send no request; they SHALL use the unavailable style only when no edit can be saved (the draft is being checked or is no longer a draft).

#### Scenario: Keyboard and accessibility

- **WHEN** a seller uses the editor with a keyboard at 390 px or 1280 px in light or dark mode
- **THEN** search, quantity, add, change and remove remain operable, warnings have text, the page has no horizontal overflow and automated WCAG 2 A/AA and 2.1 A/AA checks find no violations

#### Scenario: Focus after a change or removal

- **WHEN** a seller changes a line's quantity or removes a line with the keyboard
- **THEN** focus stays on that line's quantity field while and after its quantity is saved, and moves to the item list after a removal

#### Scenario: Remove button names the product

- **WHEN** a seller's draft has a line for product `P00012` described as `Cabo de teste`
- **THEN** the line's button shows `Remover item`, without the product code, and its accessible name is `Remover item: Cabo de teste`

#### Scenario: Buttons wait without flashing during a save

- **WHEN** a quantity save is in progress and the seller activates `Adicionado ✓` or `Remover item`
- **THEN** both keep their success and secondary looks, nothing is sent until the save ends, and after it ends `Remover item` sends one replacement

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
- **WHEN** a manager types a seller code that is not applied yet and then chooses a customer by search or from a row, or changes page
- **THEN** the typed seller keeps its text while the other filters follow the URL, since a chosen status is applied at once
- **WHEN** an open editor receives an order-not-draft conflict
- **THEN** the conflict message and the order history are visible

#### Scenario: T14 Keyboard and accessibility

- **WHEN** a seller or manager uses the example list, filters, and detail at phone and desktop widths in either theme
- **THEN** the user can tab from the filter form to the results and back from the detail, applying filters retains focus, and selecting a customer or changing pages moves focus to the next relevant control or region
- **AND** the page does not scroll horizontally, and axe reports no WCAG 2.0 or 2.1 A/AA violations

### Requirement: Order list filters apply when chosen

On Meus pedidos and Pedidos, choosing a status SHALL apply it at once, and typing a seller code SHALL apply it 600 ms after the last keystroke, both with page one and without an apply button. Applied filters SHALL stay in the list URL as before, so back, forward and the detail back link restore them. Clearing filters SHALL remain available.

#### Scenario: Status applies on selection

- **WHEN** a user chooses `Enviado` in `Status`
- **THEN** the list is requested with that status and page one, the URL carries it, focus stays on `Status`, and no `Aplicar filtros` button exists

#### Scenario: Seller applies after a pause

- **WHEN** a manager types `Nilo Serafim` in `Vendedor`
- **THEN** no request is sent for the partial text while typing, and 600 ms after the last keystroke the list is requested once with that seller and page one

#### Scenario: Back restores applied filters

- **WHEN** a user applies a status, then another, and goes back
- **THEN** the URL, the `Status` field and the rows return to the first status
