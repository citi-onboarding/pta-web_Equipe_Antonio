## Purpose

Lets a seller assemble and revisit an order draft with the server's products, prices and credit position before a separate submission flow.

## ADDED Requirements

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

The portal SHALL search active products by a trimmed code or description of 2 to 100 characters and show code, description, unit and table price. A seller SHALL be able to add, change and remove lines. A quantity MUST be an integer from 1 to 9,999; the same product MUST occupy one line with summed quantity; a draft MUST have at most 50 distinct lines. The browser MUST send only product codes and quantities, never price, subtotal, total or discount. The displayed line subtotals and total SHALL come from the confirmed order response and use reais formatting.

#### Scenario: Search and add a product

- **WHEN** a seller searches by code or description and chooses an active product with quantity 40
- **THEN** its code, description, unit and table price are shown; the confirmed order shows one line, subtotal and total in reais
- **AND** the replacement request carries product codes and quantities only

#### Scenario: Invalid and repeated quantities

- **WHEN** the seller enters 0, a fraction, more than 9,999, or adds a product whose summed quantity would exceed 9,999
- **THEN** the editor explains the error and does not replace the draft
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

The editor SHALL have labelled controls, text alongside status colors, keyboard access and no horizontal scrolling at phone and desktop widths in light and dark color schemes.

#### Scenario: Keyboard and accessibility

- **WHEN** a seller uses the editor with a keyboard at 390 px or 1280 px in light or dark mode
- **THEN** search, quantity, add, change and remove remain operable, warnings have text, the page has no horizontal overflow and automated WCAG 2 A/AA and 2.1 A/AA checks find no violations

#### Scenario: Focus after a change or removal

- **WHEN** a seller updates a line's quantity or removes a line with the keyboard
- **THEN** focus stays on that line's update control after an update, and moves to the item list after a removal
