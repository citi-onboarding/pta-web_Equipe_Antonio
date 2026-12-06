## MODIFIED Requirements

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
