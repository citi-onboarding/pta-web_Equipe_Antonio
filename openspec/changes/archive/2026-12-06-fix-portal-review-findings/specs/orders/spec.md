## MODIFIED Requirements

### Requirement: Search products and edit quantities without sending prices

The portal SHALL search active products by a trimmed code or description of 2 to 100 characters and show code, description, unit and table price, with the table price as the most prominent figure of each result. `Digite ao menos 2 caracteres para buscar.` SHALL appear right below the product search field, and only when the trimmed text has exactly one character and has not changed for 600 ms; it SHALL disappear as soon as the text is emptied or reaches two characters. A seller SHALL be able to add, change and remove lines. Each result's add button SHALL read `Adicionar` with the product description in its accessible name; once the product is in the confirmed draft, the button SHALL read `Adicionado ✓` in the success tone, keep offering to add more, and a status message SHALL announce `<descrição> adicionado ao pedido.` after each confirmed add, including the same product added twice in a row. A line quantity SHALL be saved on its own 600 ms after the seller stops typing, or at once when the field loses focus, without a separate update button; only the latest typed quantity of a line SHALL be kept when edits overlap a save in progress. A quantity MUST be an integer from 1 to 9,999; the same product MUST occupy one line with summed quantity; a draft MUST have at most 50 distinct lines. The browser MUST send only product codes and quantities, never price, subtotal, total or discount. The displayed line subtotals and total SHALL come from the confirmed order response and use reais formatting.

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
- **THEN** `Informe uma quantidade inteira de 1 a 9.999.` appears, the typed value stays for correction, and no replacement is sent

#### Scenario: Each add is announced

- **WHEN** a seller adds `Cabo de teste` and, after it is confirmed, adds it again
- **THEN** the status region changes its content on each confirmed add and reads `Cabo de teste adicionado ao pedido.` both times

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
