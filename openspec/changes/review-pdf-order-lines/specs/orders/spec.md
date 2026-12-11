## ADDED Requirements

### Requirement: The seller records a review of the imported lines

For a draft the seller can edit that has imported lines, every line SHALL offer a
decision: include it with a product that is in the order, or exclude it. A line
SHALL start with its stored decision, or as included when it is matched and its
product is in the order, and otherwise undecided. A line that suggests a product
that is not in the order SHALL say that the product has to be added first.
`Concluir revisão` MUST be unavailable while a line is undecided, an included
product is no longer in the order, or items are being saved or are unsaved. One
activation SHALL send one request with the items on screen and every line. A
stored current review SHALL show `Revisão feita em <data e hora>`.

#### Scenario: Review saved

- **WHEN** the seller decides every line and activates `Concluir revisão`
- **THEN** one request carries the items on screen and one decision per line
- **AND** `Revisão feita em` with the date appears

#### Scenario: Undecided line

- **WHEN** a line has no decision
- **THEN** `Concluir revisão` is unavailable and no request is sent

#### Scenario: Suggested product not in the order

- **WHEN** a line suggests a product the order does not hold
- **THEN** it cannot be included with it and the line says to add it first

#### Scenario: The review is refused or fails

- **WHEN** the request is refused or the network fails
- **THEN** the failure is announced, the choices stay on screen and nothing is
  resent

#### Scenario: Items changed in another place

- **WHEN** the request is refused because the items changed
- **THEN** the order and the imported lines are read again, the message
  `Os itens mudaram. Confira o pedido e conclua a revisão de novo.` appears and
  nothing is resent

#### Scenario: Order no longer a draft

- **WHEN** the order leaves DRAFT while its editor is open
- **THEN** no decision can be changed or concluded

### Requirement: A PDF draft is sent only after its current review

For a draft with imported lines, `Enviar ao ERP` and `Confirmar preços e enviar`
MUST be unavailable until the review of the current items is stored, announcing
`Revise as linhas do PDF antes de enviar.` when there is no review and
`Os itens mudaram depois da revisão. Revise de novo.` when it is outdated. No
review checkbox SHALL be shown and the send request SHALL NOT carry the review
confirmation. On `import-review-required` the portal SHALL show the reason, read
the imported lines again and MUST NOT resend. Sample orders SHALL apply the same
rules without any HTTP request.

#### Scenario: Not reviewed

- **WHEN** a PDF draft has no review
- **THEN** sending is unavailable with its reason

#### Scenario: Items changed after the review

- **WHEN** a quantity is changed and saved after the review
- **THEN** sending is unavailable until the seller reviews again

#### Scenario: The server refuses the send

- **WHEN** a send is refused as `import-review-required`
- **THEN** the reason appears, the lines are read again and nothing is resent

#### Scenario: Imported-line read fails

- **WHEN** the imported-line read fails or returns malformed data
- **THEN** sending is unavailable with a retry explanation, no manual-review
  checkbox appears and no send request is made

#### Scenario: Sample PDF order

- **WHEN** the sample PDF order is reviewed and sent
- **THEN** it is accepted, and before the review it is refused

#### Scenario: Keyboard and accessibility

- **WHEN** a seller reviews and sends with the keyboard at 390 px and 1280 px in
  light and dark color schemes
- **THEN** the order is sent, nothing overflows and no automated violation is
  found

## MODIFIED Requirements

### Requirement: Review imported PDF lines in the existing draft editor

When a draft has imported lines, its editor SHALL show the source PDF name when
carried from the triage, and SHALL list every line in document order. Each line
SHALL show its status and printed text as inert text, including when it contains
markup. The list and statuses MUST be available to a screen reader. A manual
order SHALL have no import review panel.

#### Scenario: Mixed PDF draft

- **WHEN** a seller opens a draft with matched, review and unmatched lines
- **THEN** the editor shows all of them in document order with their status

#### Scenario: Markup in the PDF

- **WHEN** printed text contains `<script>` or other HTML syntax
- **THEN** the literal text is shown and no element or script is created from it

#### Scenario: Reopen and manual order

- **WHEN** an imported draft is reopened without navigation state
- **THEN** its lines remain visible from the order's imported-line read
- **WHEN** a manual order has no imported lines
- **THEN** no import review panel is shown

#### Scenario: Imported-line read fails

- **WHEN** the imported-line read fails or returns malformed data
- **THEN** the editor announces the missing review data and offers a read retry
  without inventing line results

#### Scenario: Printed text expired

- **WHEN** imported lines arrive with `printedText` null
- **THEN** each line shows `Texto do PDF não está mais disponível.` and can still
  be decided

### Requirement: Lines to review are confirmed before sending

A draft without imported lines has something to review when an item is marked for
review or when the server refuses a send of type `order-review-required`. The
portal SHALL then offer the seller the unticked checkbox
`Revisei as linhas marcadas para revisão` above the send control. While it is
unticked, `Enviar ao ERP` and `Confirmar preços e enviar` MUST be unavailable,
with `Marque que revisou as linhas antes de enviar.` announced as their reason.
The send request SHALL carry the review confirmation only when the draft has
something to review and the box is ticked. The tick SHALL be cleared when the
items or quantities change. On the `order-review-required` refusal the portal
SHALL show `Confira as linhas marcadas para revisão antes de enviar.` and MUST
NOT resend by itself. A draft with nothing to review SHALL show no checkbox.
Sample orders SHALL apply the same rule without any HTTP request.

#### Scenario: Metre item needs the confirmation

- **WHEN** a manual draft has a metre item marked for review
- **THEN** the checkbox appears and activating `Enviar ao ERP` sends nothing
- **WHEN** the seller ticks it and sends
- **THEN** one request carries the review confirmation

#### Scenario: Nothing to review

- **WHEN** a manual draft has nothing to review
- **THEN** no checkbox appears and the request has no body

#### Scenario: The server asks for the review

- **WHEN** a send is refused as `order-review-required`
- **THEN** the message and the checkbox appear and nothing is resent

#### Scenario: Confirming changed prices keeps the confirmation

- **WHEN** a reviewed send reports changed prices and the seller confirms them
- **THEN** one request carries the quote, the price confirmation and the review
  confirmation

#### Scenario: Changing items clears the confirmation

- **WHEN** the box is ticked and an item quantity changes
- **THEN** the box is unticked and sending is unavailable again
