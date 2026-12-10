# orders Specification

## Purpose

Lets a seller assemble and revisit an order draft with the server's products, prices and credit position and send it to the ERP, and gives authenticated portal users access to the orders they can track, including status history and current credit when available.

## Requirements

### Requirement: A seller starts and revisits a draft

The portal SHALL let a seller start one draft from an eligible customer record and open it at `/pedidos/:id`. It MUST read the saved draft from the server on a later visit. The route SHALL be unavailable to visitors and ADMIN without requesting order data. MANAGER and FINANCE SHALL be allowed to read visible orders. The editor SHALL be titled `Pedido em montagem` only while the order is a draft; an order in any other status SHALL be titled `Pedido`. An editor already open when the order leaves `DRAFT` SHALL show the notice that assembly has ended, except after a send or retry started on that page, when the portal SHALL show the read-only detail without that notice and SHALL bring the editor back, with the refusal visible, if the order returns to `DRAFT`. A direct visit SHALL show the read-only detail.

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
- **WHEN** an open editor learns that the order has left `DRAFT` without a send started on that page
- **THEN** the title is `Pedido` and `Este pedido não está mais em montagem.` appears

#### Scenario: Restricted route

- **WHEN** a visitor or ADMIN opens `/pedidos/:id`
- **THEN** no order request is sent and the existing sign-in or no-access view appears
- **WHEN** MANAGER or FINANCE opens a visible order at `/pedidos/:id`
- **THEN** the order is read and the read-only detail appears

#### Scenario: Editor after a send from the same page

- **WHEN** a send started on the page takes the order out of `DRAFT`
- **THEN** the read-only detail appears without `Este pedido não está mais em montagem.`
- **WHEN** the order returns to `DRAFT` because the ERP refused it
- **THEN** the editor appears again and the refusal stays visible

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

Failed or malformed order reads MUST show no order details, with one exception: while a send is being followed, while the last confirmed status is `SENDING`, or after a send started on the page, a read that fails with a network error, a timeout, 408, 429 or a 5xx SHALL keep the last confirmed order on screen with `Não foi possível atualizar o status.` and an `Atualizar status` control. Forbidden and missing drafts SHALL have distinct messages. An address whose id is not a valid order id, and a read the server refuses as invalid (400), SHALL show the missing-draft message without a retry action; an invalid id MUST NOT be requested. Other read failures SHALL have a retry action. A failed replacement MUST NOT claim unsaved changes were saved or retry the mutation automatically. A refused replacement SHALL preserve the last confirmed draft where access still allows it. After any failed replacement, every line quantity field SHALL show the confirmed quantity again; a quantity the editor rejects before writing SHALL stay in its field for correction. When a replacement has an uncertain outcome, another edit MUST wait for a confirmed read.

#### Scenario: Forbidden, missing and malformed reads

- **WHEN** the first read of a draft returns 400, 403, 404, 500 or a successful response outside the contract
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

#### Scenario: T13 Failed read while a send is followed

- **WHEN** a read of an order being sent fails with 500 or a network error
- **THEN** the last confirmed order stays on screen with `Não foi possível atualizar o status.` and `Atualizar status`, and the order keeps being read
- **WHEN** such a read answers 403 or a response outside the contract
- **THEN** the order is hidden as for any other read

### Requirement: Explicit sample and API sources

`VITE_ORDERS_SOURCE` SHALL accept only `api` and `example` and default to `api`. API mode MUST use the protected portal API and validate every successful response; it MUST NOT fall back to examples. Example orders SHALL be used only when both `VITE_ORDERS_SOURCE` and `VITE_CUSTOMER_LOOKUP_SOURCE` are `example`; any other combination MUST use the API order source. Example mode SHALL show a sample notice, use invented data in the same contract shape and send no order or product HTTP requests. Example drafts are for demonstration and are not guaranteed to survive a closed tab. Only the server SHALL decide whether API orders are sent: sending SHALL be on for an API order only when its detail carries `submissionEnabled` `true`; `false`, or no `submissionEnabled` as from a server that does not send it yet, SHALL mean off. A saved item replacement, whose answer does not carry it, SHALL keep the value of the last read. Example orders SHALL carry `submissionEnabled` `true` and always demonstrate sending, since nothing reaches the server. While sending is off for an API order, the portal SHALL offer no send, confirm or retry control and no send follow-up, and SHALL tell the seller, as plain text and not as a note, `Este rascunho fica salvo, mas ainda não é enviado à DistriLux: o envio pelo portal entra na próxima versão. Envie o pedido pelo canal de sempre.` in the editor while the order is a draft. The customer record does not carry `submissionEnabled`, so for API orders it SHALL show the seller the same text next to `+ Novo pedido` whatever the server does with orders. Orders outside `DRAFT`, and MANAGER or FINANCE users SHALL NOT see it. While the detail says sending is on, that text SHALL NOT appear in the editor and sending SHALL follow the requirements below.

#### Scenario: Drafts are not sent while the server does not send orders

- **WHEN** a seller in API mode opens a draft whose detail has `submissionEnabled` `false` or no `submissionEnabled`
- **THEN** the not-sent notice appears in the draft editor, and neither `Enviar ao ERP` nor `Tentar de novo` appears, also on an order in `SEND_ERROR`
- **WHEN** a seller in API mode opens a customer record
- **THEN** the not-sent notice appears next to `+ Novo pedido`, whatever the server does with orders
- **WHEN** the order is outside `DRAFT`, or a manager or finance user opens the customer record
- **THEN** the not-sent notice is absent

#### Scenario: T17 Order submission on

- **WHEN** a seller in API mode opens a draft whose detail has `submissionEnabled` `true`
- **THEN** the editor shows no text saying that the draft is not yet sent to DistriLux and offers `Enviar ao ERP`, and an order in `SEND_ERROR` offers `Tentar de novo`
- **WHEN** the seller then saves an item change, whose answer does not carry `submissionEnabled`
- **THEN** the draft still offers `Enviar ao ERP`
- **WHEN** the orders are examples
- **THEN** the sample draft offers `Enviar ao ERP` without the not-sent notice

#### Scenario: Order submission flag outside the contract

- **WHEN** the order detail carries a `submissionEnabled` that is not `true` or `false`
- **THEN** the response is outside the contract and the order is not shown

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

The portal SHALL show orders in server order with customer, Recife date and time, total in reais, Portuguese status, and ERP number or an accessible missing-number label. For MANAGER and FINANCE it SHALL also show a `Vendedor` column with each order's seller code; a seller's own list SHALL NOT. Each customer name SHALL be a button named `Filtrar pedidos de {cliente}`, and a plain-text line above the rows SHALL read `Escolha o nome de um cliente para ver só os pedidos dele.` only while rows are shown. It SHALL preserve the list URL when returning from detail. With API orders, Meus pedidos SHALL show the seller, at its top and as plain text, that drafts are saved but not yet sent to DistriLux and must go through the usual channel, since the list does not carry `submissionEnabled`; MANAGER, FINANCE and example orders SHALL NOT show it.

#### Scenario: T01 Drafts are not sent while order submission is off

- **WHEN** a seller opens Meus pedidos with API orders and order submission off
- **THEN** `Este rascunho fica salvo, mas ainda não é enviado à DistriLux: o envio pelo portal entra na próxima versão. Envie o pedido pelo canal de sempre.` appears above the filters
- **WHEN** a manager or finance user opens Pedidos, the orders are examples, or order submission is on
- **THEN** that notice is absent

#### Scenario: T01 Seller opens the list

- **WHEN** a seller opens the list with a sent order followed by an order awaiting finance
- **THEN** Meus pedidos shows both in that order with their date, total, status and ERP number availability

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

On Meus pedidos and Pedidos, choosing a status SHALL apply it at once, and typing a seller code SHALL apply it 600 ms after the last keystroke, both with page one and without an apply button. Applied filters SHALL stay in the list URL as before, so back, forward and the detail back link restore them. The filters SHALL offer `Limpar filtros` while any of them is applied or has text, and only then; using it SHALL move focus to `Status`.

#### Scenario: Status applies on selection

- **WHEN** a user chooses `Enviado` in `Status`
- **THEN** the list is requested with that status and page one, the URL carries it, focus stays on `Status`, and no `Aplicar filtros` button exists

#### Scenario: Seller applies after a pause

- **WHEN** a manager types `Nilo Serafim` in `Vendedor`
- **THEN** no request is sent for the partial text while typing, and 600 ms after the last keystroke the list is requested once with that seller and page one

#### Scenario: Back restores applied filters

- **WHEN** a user applies a status, then another, and goes back
- **THEN** the URL, the `Status` field and the rows return to the first status

#### Scenario: Clearing appears when there is something to clear

- **WHEN** a user opens the list without filters
- **THEN** the filters have no `Limpar filtros`
- **WHEN** a status, a customer or a seller is applied, or a customer search or a seller is typed
- **THEN** `Limpar filtros` appears, and using it empties every filter, removes itself and leaves the focus on `Status`

### Requirement: Leaving waits for a pending quantity

When the seller leaves a draft for another page while a quantity field differs from its confirmed quantity, or a typed quantity is queued or being saved, the portal SHALL stay on the draft and show `Ainda estamos salvando o pedido.` while a quantity is queued or being saved, or else `Uma quantidade alterada ainda não foi salva.`, with `Continuar no pedido` and `Sair sem salvar`, and move focus to that notice. It SHALL leave on its own once nothing is pending. `Continuar no pedido` SHALL stay on the draft and `Sair sem salvar` SHALL leave at once. With nothing pending, leaving SHALL not be held. No browser dialog SHALL be used.

#### Scenario: Leave during a save

- **WHEN** 60 is being saved and the seller goes to Meus pedidos
- **THEN** the draft stays with the notice and, once 60 is confirmed, Meus pedidos opens

#### Scenario: Stay or leave without saving

- **WHEN** a field shows 0 and the seller goes to Meus pedidos
- **THEN** `Uma quantidade alterada ainda não foi salva.` appears; `Continuar no pedido` keeps the draft and `Sair sem salvar` opens Meus pedidos

### Requirement: A seller sends a draft to the ERP

The portal SHALL offer `Enviar ao ERP` on the seller's draft and send nothing but the order identity, plus the confirmed price quote when confirming changed prices. The control MUST be locked from the first activation until an answer, also after leaving and reopening the order in the same tab. It SHALL be locked with `Adicione um item para enviar.` on an empty draft and while items are being recovered. While items are being saved it SHALL wait, keeping its look and ignoring activations. With `Aguarde salvar ou corrija as quantidades alteradas antes de enviar.`, it SHALL be locked while any quantity field differs from its confirmed quantity, waiting to be saved or invalid, and while a typed quantity is queued or being saved and not confirmed yet; this lock SHALL also apply to confirming prices. While a send runs, `Enviando…` SHALL show and no item SHALL be added, changed or removed. A send MAY take 90 seconds, reading its answer included, before the portal gives up waiting. A successful answer SHALL show `Enviado ao ERP · nº N`; the number SHALL stay visible on that page and after reopening the order in the same tab even when later reads carry no number. After a reload, the portal SHALL show the number the server returns with the order, or `Enviado ao ERP` when it returns none. When the answer says the ERP applied other prices, the portal SHALL also show `O ERP aplicou preços diferentes dos confirmados. O pedido mostra os valores do ERP.`

#### Scenario: T01 Slow successful send

- **WHEN** a seller activates `Enviar ao ERP` and the server answers 15 seconds later with number 70001
- **THEN** one request without price quote was sent, `Enviando…` showed with item controls locked, and `Enviado ao ERP · nº 70001` appears in the read-only detail
- **AND** the number stays when later reads have no number, also after leaving and reopening the order

#### Scenario: T02 Answers are validated

- **WHEN** a successful send answer lacks a positive order number or does not say whether values changed
- **THEN** it is treated as an unconfirmed send
- **WHEN** the order detail carries or omits the ERP number and the ownership flag
- **THEN** the order is shown

#### Scenario: T03 Repeated activation

- **WHEN** send, confirm or retry is activated twice by mouse or keyboard, or the seller leaves and reopens the order before the answer
- **THEN** exactly one request was sent and the control is never usable meanwhile

#### Scenario: T04 Locks before sending

- **WHEN** the draft is empty, a replacement is in flight or unconfirmed, or a quantity field shows 60 or 0 over a saved 40
- **THEN** sending is locked or waits with the matching explanation and nothing is sent
- **WHEN** the field is restored to 40, or 600 ms later 60 is saved and confirmed
- **THEN** sending is unlocked
- **WHEN** 7 is typed while 5 is being saved
- **THEN** sending stays locked until 7 is confirmed
- **WHEN** Enter is pressed in an unchanged field
- **THEN** sending stays unlocked

#### Scenario: T19 ERP applied other prices

- **WHEN** a successful answer says values changed
- **THEN** the sent text and the changed-prices text appear over the values read again
- **WHEN** it says values did not change
- **THEN** only the sent text appears

### Requirement: A blocked send shows its reason

When the server blocks a send only for credit, the portal SHALL show `Bloqueado por crédito: disponível R$ A · pedido R$ T · passou R$ E` with the server's figures. For other sets of reasons it SHALL show `Envio bloqueado` with one line per reason: `Acima do limite: disponível R$ A · pedido R$ T · passou R$ E`, `O cliente tem título vencido.`, `O cliente está inativo no ERP.`, `O cliente está bloqueado no ERP.` or `O cliente não foi encontrado no ERP.`, with figures only for the credit limit. The notice SHALL disappear when items change, a new send starts, or the order is forwarded to finance. A `CREDIT_BLOCKED` order opened later SHALL show `Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: disponível R$ A · pedido R$ T · passou R$ E` from the current credit, without the last part when nothing exceeds it, and its credit card SHALL add `O bloqueio usou o crédito do momento do envio.`, since today's credit leaves out orders in transit and may show more than the total. The owner seller of a `CREDIT_BLOCKED` order SHALL get the control `Encaminhar ao financeiro` (see the forwarding requirement); no send control SHALL exist for it.

#### Scenario: T05 Blocked by credit

- **WHEN** a send is blocked only for credit with available 2500000, total 2680000 and excess 180000 cents
- **THEN** the alert reads `Bloqueado por crédito: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00`, no send control remains, and the owner seller gets `Encaminhar ao financeiro` once the read says `CREDIT_BLOCKED`
- **WHEN** a `CREDIT_BLOCKED` order is loaded with that available amount and excess
- **THEN** it reads `Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00`
- **WHEN** available is 3000000 and nothing exceeds it
- **THEN** it reads `Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: disponível R$ 30.000,00 · pedido R$ 26.800,00` and the credit card adds `O bloqueio usou o crédito do momento do envio.`

#### Scenario: T08 Other block reasons

- **WHEN** a send is blocked for overdue receivables, an inactive, blocked or missing customer, or the credit limit together with another reason
- **THEN** each reason shows its own text, figures appear only for the credit limit, the draft stays editable and the notice disappears after an item change or a new send

### Requirement: Changed prices are confirmed inside the page

When the server reports changed prices with a quote, the portal SHALL list each changed item with description, code and `R$ old → R$ new`, then `Novo total: R$ …`, and replace `Enviar ao ERP` with `Confirmar preços e enviar`. Focus SHALL move to the review heading. Nothing SHALL be sent until the seller confirms; no browser dialog SHALL be used. Confirming SHALL send that quote. A second price conflict SHALL replace the figures and the quote; an item change, a new send or leaving the page SHALL discard them. A price conflict without a quote SHALL be treated as an unknown refusal.

#### Scenario: T06 Review and confirm

- **WHEN** a send reports P00012 changing from 1890 to 1940 cents
- **THEN** `R$ 18,90 → R$ 19,40` and the new total appear with focus on the review heading, and nothing else is sent
- **WHEN** the seller activates `Confirmar preços e enviar`
- **THEN** one request carries that quote and the confirmation, and the order ends as sent with its number, with focus on the result
- **WHEN** the answer is another price conflict
- **THEN** the new figures appear and the next confirmation uses the new quote
- **WHEN** an item changes while the review is open
- **THEN** the review is discarded

### Requirement: Send failures and refusals can be understood and retried

A failed delivery SHALL be shown by the order status read afterwards: `Erro de envio` with `Tentar de novo`, or `Enviando…`. For 30 seconds after the last history entry into `SEND_ERROR`, and never longer than 30 seconds from when the page shows it, `Tentar de novo` SHALL be unavailable with `Aguarde alguns segundos para tentar de novo.`; only the screen changes when the wait ends. A retry SHALL happen only on activation. When the ERP refuses the order, the portal SHALL show the reason the server provides, once, keep the draft editable and mark each line whose product the refusal names with `Recusado pelo ERP` until the items change; a draft whose last history entry records that refusal SHALL show `Última recusa do ERP:` followed by the reason. A retry refused because the customer cannot buy SHALL show `Não dá para reenviar agora` with one line per reason, without figures, keeping `Tentar de novo`. A retry refused as already being sent while the order is still `SEND_ERROR` SHALL show `O envio acabou de falhar. Aguarde cerca de 30 segundos e tente de novo.` The other refusals SHALL show: unavailable products `Produto indisponível para pedido: X, Y.`; other rule refusals `Não foi possível enviar o pedido. Confira os itens.`; not allowed `Você não pode enviar este pedido.`; not found `Pedido não encontrado.`; too many attempts `Muitas tentativas de envio. Aguarde um minuto e tente de novo.`; order no longer a draft or not retryable `O pedido mudou. Confira o status atual.`; order changed during the check `O pedido mudou durante a conferência. Confira e envie de novo.`; anything else `Não foi possível enviar o pedido.` Progress and success SHALL be announced as status, blocks, refusals and errors as alerts, and focus SHALL move to the result when the focused control disappears.

#### Scenario: T07 Send error and retry

- **WHEN** delivery fails and the order reads `SEND_ERROR`
- **THEN** `Erro de envio` and `Tentar de novo` appear and nothing is sent for 5 minutes
- **WHEN** the order entered `SEND_ERROR` 10 seconds ago
- **THEN** `Tentar de novo` is unavailable with the wait text, becomes usable 20 seconds later and nothing is sent
- **WHEN** the device clock is 10 minutes behind the server
- **THEN** the wait still ends 30 seconds later
- **WHEN** the seller activates `Tentar de novo` and the server answers number 70001
- **THEN** one retry was sent and `Enviado ao ERP · nº 70001` appears and stays
- **WHEN** a retry is refused by the ERP
- **THEN** the editor returns with the reason

#### Scenario: T09 Refusals

- **WHEN** the ERP refuses with `O ERP recusou o produto P00099.`
- **THEN** that text appears exactly once in the send area and the editor stays usable
- **WHEN** the refusal names P00012 in a draft with two lines
- **THEN** only the P00012 line shows `Recusado pelo ERP`
- **WHEN** that draft is loaded again
- **THEN** it appears after `Última recusa do ERP:`, and not once a later history entry exists
- **WHEN** a send answers another rule refusal, too many attempts, a changed order, no longer a draft or not retryable
- **THEN** its text appears and nothing else is sent

#### Scenario: T18 Retry refused

- **WHEN** a retry answers that the customer cannot buy
- **THEN** `Não dá para reenviar agora` and the reasons appear without figures and `Tentar de novo` remains
- **WHEN** a retry answers already being sent and the order still reads `SEND_ERROR`
- **THEN** the 30 seconds message appears, the control is usable and nothing else is sent for 5 minutes

### Requirement: The portal never resends and locks after an uncertain answer

The portal MUST NOT send or retry without an activation, including after losing and regaining the network; an activation while offline MUST NOT be kept to be sent later. After a network error, a timeout, 408, 500, 502, 504 or a success outside the contract it SHALL show `Não foi possível confirmar o envio. Confira o status antes de enviar de novo.`; after another unavailability, which also comes when the server cannot read the ERP before sending, `O envio pelo portal está indisponível agora e nada foi enviado. Tente mais tarde ou envie o pedido pelo canal de sempre.` In those cases and after a failed delivery the controls SHALL stay locked until a read of the order succeeds, with `Atualizar status` available to read again.

#### Scenario: T12 Uncertain and unavailable answers

- **WHEN** a send ends in a network error, a 90 second timeout, 500, 502, 504, a success outside the contract or another unavailability, or is activated while offline
- **THEN** the matching message appears and sending stays locked until a read succeeds
- **AND** regaining the network or waiting sends no second request
- **WHEN** the answer of a send arrives but its body stalls
- **THEN** after 90 seconds the uncertain message appears, sending and items stay locked until a read succeeds, and no second request is sent

### Requirement: An order being sent is followed until it settles

While an order is `SENDING`, the portal SHALL show `Enviando…`, offer no send control and read the order every 5 seconds, also in a hidden tab, for at most 125 seconds, counted from the last history entry into `SENDING` when there is one and never longer than 125 seconds from when the page sees it. After that it SHALL stop and show `O envio está demorando mais que o esperado.` with `Atualizar status`, which only reads, and, for the owner seller, `Tentar de novo`. When a send or retry answers that the order is already being sent, the portal SHALL follow it for a new 125 seconds, showing `Enviando…` with no send or item control, while reads say `DRAFT` or `SENDING`. That follow-up SHALL end when a read shows another status, shows `DRAFT` after it saw `SENDING`, or shows a `DRAFT` with a new refusal in its history. If it times out on a `DRAFT`, no retry SHALL be offered and sending SHALL stay locked until a later read succeeds. Reading SHALL stop once the order settles. The tab SHALL remember each activation, and each answer that the order is already being sent, until an answer or a read says how that send ended or its follow-up time runs out, so leaving and reopening the order, or reloading it while the server still checks the send, keeps that follow-up and its lock; the 125 seconds count from the activation, or from the answer that the order is already being sent, and never longer than 125 seconds from when the page sees it. Until an answer, the follow-up of an activation, a send or a retry, SHALL hold while reads show the order with the status and history entries it had at the activation, and SHALL end on `SENDING` followed by another status, or on any other change. Only reads answered since the follow-up started SHALL count. The tab SHALL keep only the order id, the user id and the start time; what the page saw (the status and the counts of history entries and refusals at the activation, and whether it saw `SENDING` or an answer that the order was already being sent) SHALL stay in the page memory and go with a reload, after which a `DRAFT` or `SEND_ERROR` read is followed until the time runs out. It MUST ignore what another user left and SHALL forget it all when the session ends, when a sign-in fails and when another user signs in. A follow-up whose time ran out while the order was not open SHALL be dropped without a notice, leaving the fresh read to decide.

#### Scenario: T11 Follow until settled

- **WHEN** a page loads an order that is `SENDING` and a later read says `SENT`, with or without a number
- **THEN** `Enviando…` showed, the order was read every 5 seconds, the matching sent text appears and reading stops
- **WHEN** a send answers already being sent and reads say `DRAFT`, then `SENDING`, then `SENT`
- **THEN** `Enviando…` stays with no usable send or item control, the sent text appears and only one send request was made
- **WHEN** the reads stay `DRAFT`
- **THEN** after 125 seconds the delay notice appears without `Tentar de novo`, and `Atualizar status` releases `Enviar ao ERP`
- **WHEN** the read is a `DRAFT` with a new refusal, or reads say `SENDING` then `DRAFT`
- **THEN** the controls are released and a refusal is shown when there is one

#### Scenario: T11 Follow across leaving and reloading

- **WHEN** a send answers already being sent and the seller leaves and reopens the order, or reloads it
- **THEN** `Enviando…` stays with no usable send or item control, the 125 seconds still count from that answer, and no second send request is made
- **WHEN** the seller reloads the order while the server still checks a send or a retry, before any read says `SENDING`
- **THEN** the order is followed the same way from the activation, with neither `Enviar ao ERP` nor `Tentar de novo` usable, until a read settles it or the delay notice appears, and no second request is made
- **WHEN** another user signs in on the tab, the session ends, or the follow-up time ran out while the order was closed
- **THEN** nothing of that send is followed and the controls follow the fresh read

#### Scenario: T13 Sending too long

- **WHEN** an order is still `SENDING` after 125 seconds
- **THEN** reading stops and the delay notice appears with `Atualizar status` and, for the owner seller only, `Tentar de novo`
- **WHEN** a page opens an order that entered `SENDING` 5 minutes ago
- **THEN** the delay notice and `Tentar de novo` appear at once and no periodic read follows
- **WHEN** the seller activates `Tentar de novo` and it answers already being sent
- **THEN** one retry was sent and the order is followed again every 5 seconds

### Requirement: Only the owner seller controls sending

Send, confirm and retry controls and send status texts SHALL exist only for a SELLER who receives the customer's current credit and is not reported by the server as someone other than the owner. When the server does not report ownership, the credit rule alone applies and the server's refusal is shown. A seller reported as not the owner SHALL get the read-only detail instead of the editor. Any reader SHALL still see the delay notice with `Atualizar status`.

#### Scenario: T10 Who gets the controls

- **WHEN** a manager, a finance user, a seller without credit or a seller reported as not the owner opens a `DRAFT`, `SEND_ERROR` or long `SENDING` order
- **THEN** neither `Enviar ao ERP` nor `Tentar de novo` exists and nothing is sent
- **WHEN** the owner flag is true or absent for a seller with credit
- **THEN** the control exists
- **WHEN** a seller reported as not the owner opens a `DRAFT`
- **THEN** no editor, quantity field or remove control exists
- **WHEN** a send answers not allowed
- **THEN** `Você não pode enviar este pedido.` appears

### Requirement: Send errors expose no server data

Apart from the ERP refusal reason, the portal SHALL show only its own texts about a failed send. Response bodies MUST NOT appear on screen, in the browser console or in error reports; an unexpected answer SHALL be reported with its status only.

#### Scenario: T14 Marked error bodies

- **WHEN** error answers or a malformed success carry a marker in their texts and extra fields
- **THEN** only the portal's texts appear and the marker is in no page text, console output or error report

### Requirement: Sample orders demonstrate sending

With sample orders, sending SHALL demonstrate a successful send, a price change to confirm, a credit block, a send error followed by a successful retry and the refusal of a send or retry in the wrong status, without any HTTP request.

#### Scenario: T15 Sample outcomes

- **WHEN** sample drafts are sent, confirmed and retried
- **THEN** each of those outcomes can be reached and no HTTP request is made

### Requirement: Sending remains usable across themes and widths

Sending, price review, blocks and retry SHALL work by keyboard at 390 px and 1280 px in light and dark color schemes, with status carried by text, no horizontal scrolling, no browser dialog and no automated WCAG 2.1 A/AA violation.

#### Scenario: T16 Keyboard and accessibility of sending

- **WHEN** a seller sends, confirms a changed price, reaches a credit block and retries a send error with the keyboard at both widths and themes
- **THEN** focus lands on each result, nothing overflows, no browser dialog opens and no violation is found

### Requirement: The owner seller forwards a credit-blocked order to finance

The portal SHALL show `Encaminhar ao financeiro` only to a SELLER on an order with status `CREDIT_BLOCKED`, with credit information and `isOwner` not false, regardless of whether sending is enabled. The button SHALL open, in the same page, a labeled `Justificativa` field with a character count, `Enviar ao financeiro` and `Cancelar`. The justification SHALL be trimmed, have 10 to 500 characters, and be sent as exactly `{ "justification": <text> }` to `POST /api/v1/orders/{id}/forward`; invalid text SHALL send nothing and show `Escreva pelo menos 10 caracteres.` or `Use até 500 caracteres.` next to the field. The sending button SHALL lock from the first click until the answer. After success the portal SHALL reread the order and show `Aguardando financeiro`, and SHALL clear the blocked-send alert. A failed forward SHALL show a fixed Portuguese message, reread the order and never repeat by itself.

#### Scenario: T01 The owner forwards the order

- **WHEN** the owner seller opens a `CREDIT_BLOCKED` order, clicks `Encaminhar ao financeiro` and sends a justification padded with spaces
- **THEN** exactly one forward request goes out with the trimmed text, the order is reread and the notice reads `Aguardando financeiro` with no forward button left

#### Scenario: T02 Justification length

- **WHEN** the text is `ok`, 9 characters, only spaces or 501 characters
- **THEN** the matching message shows, nothing is sent and the typed text stays
- **WHEN** the text has exactly 10 or exactly 500 characters
- **THEN** one request goes out

#### Scenario: T03 Only a limit-only block can be forwarded

- **WHEN** the order is `DRAFT` after a send blocked by an overdue title, an inactive or blocked customer, or the credit limit together with another reason, or is `SENDING`, `SENT`, `SEND_ERROR`, `AWAITING_FINANCE`, `APPROVED` or `REJECTED`
- **THEN** no forward control exists and no forward request goes out

#### Scenario: T04 Roles and ownership

- **WHEN** a MANAGER or FINANCE user opens the order, or a SELLER with `isOwner` false or without credit information
- **THEN** no forward control exists
- **WHEN** sending is disabled and the owner seller opens a `CREDIT_BLOCKED` order
- **THEN** the forward control still exists

#### Scenario: T05 Forward errors

- **WHEN** the server answers `409 order-not-forwardable`, `403`, `404`, `400`, `429`, `503`, a network error, a timeout, a body outside the contract or an unknown 409
- **THEN** a fixed Portuguese message shows (`429` reads `Muitos encaminhamentos em pouco tempo. Aguarde um minuto e tente de novo.`), the order is reread, exactly one request was sent and no server text appears on screen, console or error report; a body outside the contract or an unknown answer is reported once, with its status only

#### Scenario: T06 Double click

- **WHEN** the seller double-clicks `Enviar ao financeiro`, or presses Enter twice
- **THEN** exactly one request goes out and the button stays locked until the answer

#### Scenario: T22 Forward after a blocked send on the same page

- **WHEN** the owner seller forwards an order whose blocked-send alert is on screen
- **THEN** only `Aguardando financeiro` remains and no `Bloqueado por crédito` alert is shown

### Requirement: Finance users read the queue of orders waiting for a decision

The portal SHALL show, at `/fila-do-financeiro` for FINANCE and MANAGER, the orders returned by `GET /api/v1/finance-queue` in the server order (oldest first), each with customer name and code, seller, total, available limit, excess, justification and waiting time. Each order SHALL link to its order at `/pedidos/{id}` with the text `Ver pedido` and the accessible name `Ver pedido de <customer>`. Money SHALL be shown only through the shared reais formatter (a negative available with the minus sign, a zero excess as `R$ 0,00`). The justification SHALL be plain text. The waiting time SHALL read `Espera há menos de 1 minuto`, `Espera há N minuto(s)`, `Espera há N hora(s)` or `Espera há N dia(s)`, rounded down, followed by `desde` and a `<time>` element carrying the exact Recife date and time; the page SHALL reread when it opens, after each decision and on `Atualizar`, with no polling. The response SHALL be validated; an invalid response SHALL show the read error, never partial orders. The states SHALL read `Carregando a fila…`, `Nenhum pedido aguardando o financeiro.` and `Não foi possível carregar a fila.` with `Tentar de novo`. The layout SHALL not scroll horizontally at 390 px, whatever the length of a justification.

#### Scenario: T07 Rows

- **WHEN** FINANCE or MANAGER opens the queue with three orders
- **THEN** the orders keep the server order and show customer, code, seller, `R$ 26.800,00`, `R$ 25.000,00`, `R$ 1.800,00`, the justification as literal text and `Espera há 2 horas`; a negative available shows `−R$ 1.200,00`

#### Scenario: T07 Each row links to the order detail

- **WHEN** FINANCE or MANAGER opens the queue and activates `Ver pedido` on an order
- **THEN** the link is named `Ver pedido de <customer>` and leads to `/pedidos/{id}`, and the order page shows `Aguardando financeiro` with no decision control

#### Scenario: T08 Queue states

- **WHEN** the answer is empty, pending, `500`, a network error, `403`, or outside the schema
- **THEN** the matching state shows, no order of an invalid answer is rendered, and `Tentar de novo` or `Atualizar` rereads without sending a decision

#### Scenario: T18 Waiting label

- **WHEN** the waiting time is 59 s, 60 s, 59 min, 60 min, 23 h 59 min, 24 h, 3 days or negative (clock skew)
- **THEN** the label is `há menos de 1 minuto`, `há 1 minuto`, `há 59 minutos`, `há 1 hora`, `há 23 horas`, `há 1 dia`, `há 3 dias` and `há menos de 1 minuto`

### Requirement: Finance users approve or reject with confirmation in the page

Each queue row SHALL offer `Aprovar` and `Recusar`, whose accessible names include the customer. `Aprovar` SHALL open in the row `Quem autorizou (opcional)` (trimmed, up to 120 characters; empty means no request body, otherwise exactly `{ "authorizedBy": <text> }`) and `Confirmar aprovação` / `Cancelar`. `Recusar` SHALL open `Motivo da recusa` (trimmed, 10 to 500 characters, sent as `{ "reason": <text> }`) and `Confirmar recusa` / `Cancelar`. No browser dialog SHALL be used. No amount, price or total SHALL be sent. While a decision is in flight, including after the user leaves and returns to the page, every decision button of the page SHALL be locked. After a successful decision, and after an uncertain answer (network error, timeout, `500`, an untyped `503` or a body outside the contract), the buttons SHALL stay locked until a later read of the queue succeeds, also when that read starts the queue again after the cache dropped it. The portal SHALL never repeat a decision by itself. After success the queue, the order and the orders list SHALL be reread.

#### Scenario: T09 Approve

- **WHEN** FINANCE opens `Aprovar`, types `  Diretoria – Rafael  ` and confirms
- **THEN** exactly one approve request goes out with `{"authorizedBy":"Diretoria – Rafael"}`, the page says the order was approved and sent to the ERP with its number, and the row leaves after the queue is reread; with an empty field the request has no body; `valuesChanged` true adds the warning that the ERP applied other prices; `Cancelar` sends nothing

#### Scenario: T10 Double click

- **WHEN** the user double-clicks `Confirmar aprovação` or `Confirmar recusa`, or presses Enter twice, or leaves and returns while the answer is pending
- **THEN** exactly one request goes out and every decision button stays locked until the answer
- **WHEN** an approval succeeds while another order of the same customer is in the queue, and the reread of the queue is slow
- **THEN** every decision button stays locked until the reread ends, and the decided row leaves with it
- **WHEN** an uncertain answer arrives while the user is away and the cache drops the queue before the user comes back
- **THEN** the buttons are free once the queue is read again

#### Scenario: T11 Authorized-by length

- **WHEN** `Quem autorizou` has 120 characters
- **THEN** the request goes out
- **WHEN** it has 121
- **THEN** `Use até 120 caracteres.` shows and nothing is sent

#### Scenario: T12 Reject

- **WHEN** the reason is empty, only spaces, 9 or 501 characters
- **THEN** the matching message shows and nothing is sent
- **WHEN** the reason has 10 characters
- **THEN** one request goes out with the trimmed reason and the row leaves after the queue is reread

#### Scenario: T13 Already decided

- **WHEN** approve or reject answers `409 order-not-awaiting-finance`, or approve answers `409 order-being-sent`
- **THEN** the page shows `Este pedido já foi decidido.` with no technical text and rereads the queue
- **WHEN** reject answers `order-being-sent` or an unknown 409 type
- **THEN** only the generic message shows
- **WHEN** approve answers `409 customer-not-eligible`
- **THEN** one line per reason shows, followed by `O pedido continua na fila. Se a situação do cliente não mudar, recuse com o motivo para avisar o vendedor.`, the row stays and `Recusar` sends exactly one rejection

#### Scenario: T14 Approve failures

- **WHEN** approve answers `422 order-refused-by-erp`, `503 order-send-failed`, an untyped `503`, `429`, `403`, `404`, `400`, a network error, a timeout, `500` or a body outside the contract
- **THEN** each shows its own fixed Portuguese message (the refusal shows the server's Portuguese detail as plain text and says the order went back to draft), the queue is reread, uncertain answers keep the buttons locked until that read succeeds (the untyped `503` says sending is unavailable and nothing was sent, and locks them too; `503 order-send-failed` does not lock), `429` reads `Muitas aprovações em pouco tempo. Aguarde um minuto e tente de novo.`, no body, title or instance reaches the screen, console or error report, and a body outside the contract or an unknown answer is reported once, with its status only

#### Scenario: T21 Reject failures

- **WHEN** reject answers `400`, `403`, `404`, `429`, a network error, a timeout, `500`, `503` or a body outside the contract
- **THEN** each shows its own fixed Portuguese message, the queue is reread, uncertain answers (`503` included, which says the rejection could not be confirmed) keep the buttons locked until that read succeeds, `429` reads `Muitas recusas em pouco tempo. Aguarde um minuto e tente de novo.`, nothing repeats, no server text reaches the screen, console or error report, and a body outside the contract or an unknown answer is reported once, with its status only

### Requirement: Every reader sees the finance status of an order

While an order is `AWAITING_FINANCE`, the order page SHALL show for every reader a notice `Aguardando financeiro`. While it is `REJECTED` and the `AWAITING_FINANCE → REJECTED` entry is the last of the history, the page SHALL show `Recusado pelo financeiro: <reason>` as an alert with the reason as plain text, or `Recusado pelo financeiro.` when there is no reason. The note of an older rejection SHALL NOT show once the order is no longer `REJECTED`.

#### Scenario: T16 Waiting and rejected orders

- **WHEN** a seller or manager opens an `AWAITING_FINANCE` order
- **THEN** the notice `Aguardando financeiro` shows
- **WHEN** they open a `REJECTED` order whose last entry has the note `Cliente com título vencido há 40 dias`
- **THEN** `Recusado pelo financeiro: Cliente com título vencido há 40 dias` shows as plain text
- **WHEN** the rejected order has no note
- **THEN** `Recusado pelo financeiro.` shows

### Requirement: The sample source mirrors the finance contract

With `VITE_ORDERS_SOURCE` set to the sample source, forward, queue, approve and reject SHALL answer without any HTTP request, in the shapes of the API and parsed with the same schemas, with the same `ApiError` shapes: `403` for a role without access, `409 order-not-forwardable` and `409 order-not-awaiting-finance` for a wrong status. Approving SHALL leave the order `SENT` with a number and history entries without a name; rejecting SHALL leave it `REJECTED` with the reason as the note.

#### Scenario: T17 Sample flow

- **WHEN** a sample draft blocked by limit is forwarded, FINANCE reads the queue, approves one order and rejects another
- **THEN** no HTTP request is made, the forwarded draft appears in the queue with its justification, the approved order is `SENT` with a number and the rejected one shows its reason to the seller

#### Scenario: T19 Cache after a decision

- **WHEN** an order is decided in the queue and the same user opens the order afterwards
- **THEN** the order page shows the new status

### Requirement: The finance flow remains usable across themes and widths

The forward panel, the queue, the confirmation panels and the finance notices SHALL pass axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) in light and dark at 390 and 1280 px, SHALL work by keyboard, SHALL not show status by color alone and SHALL not scroll horizontally at 390 px.

#### Scenario: T20 End to end in sample mode

- **WHEN** FINANCE opens the queue by keyboard, opens `Aprovar` and confirms with Enter
- **THEN** the row leaves, and axe finds no violation on the queue with and without each confirmation panel, on the order page with the forward panel and its validation error, and on a rejected order

### Requirement: The order list follows the approved board

The order list SHALL show, above its title, `Pedidos · atualizado em dd/mm` with the current day in Recife and, below it, `Acompanhe os seus pedidos, o status de cada um e o número no ERP.` for a seller or `Acompanhe os pedidos da equipe, o status de cada um e o número no ERP.` for a manager or finance user. Its columns SHALL be, in this order, `Cliente`, `Data e hora` with the year, `Total`, `Status`, `Nº ERP`, `Vendedor` for teams only, and `Pedido`, whose link reads `Ver pedido` and is named after the customer and the moment of the order. Orders awaiting finance and orders with a send error SHALL be marked as needing attention. Totals above R$ 6.000,00 and above R$ 20.000,00 SHALL stand out in two growing degrees, without depending on it to be read.

#### Scenario: Heading of the list

- **WHEN** a seller or a manager opens the list on 2026-12-07 in Recife
- **THEN** `Pedidos · atualizado em 07/12` appears above the title and the subtitle of the role below it

#### Scenario: Columns and link

- **WHEN** a manager's list shows an order of Elétrica Suape from 2026-12-01 at 14:10 in Recife
- **THEN** the columns are `Cliente`, `Data e hora`, `Total`, `Status`, `Nº ERP`, `Vendedor` and `Pedido`
- **AND** the row shows `01/12/2026 às 14h10` and a `Ver pedido` link named `Ver pedido de Elétrica Suape de 01/12/2026 às 14h10`

#### Scenario: Orders that need attention

- **WHEN** the list shows orders in every status
- **THEN** only those awaiting finance and those with a send error are marked

#### Scenario: Degrees of the total

- **WHEN** totals are R$ 6.000,00, R$ 6.000,01, R$ 20.000,00 and R$ 20.000,01
- **THEN** the first has no emphasis, the next two have the first degree, and the last has the second

### Requirement: The finance queue follows the approved board

The finance queue SHALL show `Crédito · pedidos acima do limite` above its title and `Pedidos que passaram do limite do cliente e esperam uma decisão, do mais antigo para o mais novo.` below it, and with sample orders the note `Dados de exemplo · estes pedidos não vêm do servidor.`, as the order list has. Once the queue is read, a line SHALL count the orders as `1 pedido aguardando` or `<n> pedidos aguardando`, beside `Atualizar`. Each order SHALL be one card in a list named `Pedidos aguardando o financeiro`, with the customer's name, `<code> · <seller>`, `Ver pedido`, the waiting time as a status, `Total`, `Disponível` and `Passou` as large figures, a decorative bar that splits the available part from the excess, the `Justificativa`, and the decision controls. The bar SHALL show no available part when the available amount is zero or negative and SHALL stay whole when both amounts are zero.

#### Scenario: Heading and count

- **WHEN** a finance user opens a queue with three orders
- **THEN** the eyebrow and the subtitle appear around the title and `3 pedidos aguardando` appears beside `Atualizar`

#### Scenario: The bar of an order

- **WHEN** an order has R$ 1.800,00 available and passes it by R$ 1.800,00, and another has −R$ 1.200,00 available
- **THEN** the first bar is split in two equal parts and the second has only the excess part

### Requirement: The order editor links back to the customer record

The order page SHALL offer, above its heading, the shared `Voltar para` link named `Voltar para Ficha do cliente`, pointing to `/clientes/<customer code>` of the order's customer, with the code encoded for the address. Following it SHALL open that customer's record.

#### Scenario: Returning from a draft to its customer

- **WHEN** a seller opens the draft of customer `EX-C-9005` and selects `Voltar para Ficha do cliente`
- **THEN** the address is `/clientes/EX-C-9005` and the customer's record opens.
