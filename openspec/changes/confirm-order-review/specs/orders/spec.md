## ADDED Requirements

### Requirement: Lines to review are confirmed before sending

A draft has something to review when an item is marked for review, when a line of its PDF import is not matched, or when the server refuses a send of type `order-review-required`. The portal SHALL then offer the seller the unticked checkbox `Revisei as linhas marcadas para revisão` above the send control. While it is unticked, `Enviar ao ERP` and `Confirmar preços e enviar` MUST be unavailable, with `Marque que revisou as linhas antes de enviar.` announced as their reason. The send request SHALL carry the review confirmation only when the draft has something to review and the box is ticked. The tick SHALL be cleared when the items or quantities change. On the `order-review-required` refusal the portal SHALL show `Confira as linhas marcadas para revisão antes de enviar.` and MUST NOT resend by itself. A draft with nothing to review SHALL show no checkbox. Sample orders SHALL apply the same rule without any HTTP request.

#### Scenario: Metre item needs the confirmation

- **WHEN** a draft has a metre item marked for review
- **THEN** the checkbox appears and activating `Enviar ao ERP` sends nothing
- **WHEN** the seller ticks it and sends
- **THEN** one request carries the review confirmation

#### Scenario: Unmatched PDF line needs the confirmation

- **WHEN** the only odd line of a draft from a PDF was not found
- **THEN** the checkbox appears
- **WHEN** a draft has nothing to review
- **THEN** no checkbox appears and the request has no body

#### Scenario: The server asks for the review

- **WHEN** a send is refused as `order-review-required`
- **THEN** the message and the checkbox appear and nothing is resent

#### Scenario: Confirming changed prices keeps the confirmation

- **WHEN** a reviewed send reports changed prices and the seller confirms them
- **THEN** one request carries the quote, the price confirmation and the review confirmation

#### Scenario: Changing items clears the confirmation

- **WHEN** the box is ticked and an item quantity changes
- **THEN** the box is unticked and sending is unavailable again

#### Scenario: Sample draft with a metre item

- **WHEN** a sample draft with a metre item is sent without the confirmation
- **THEN** it is refused as `order-review-required` and nothing changes

#### Scenario: Keyboard and accessibility of the review

- **WHEN** a seller ticks the box and sends with the keyboard at 390 px and 1280 px in light and dark color schemes
- **THEN** the order is sent, nothing overflows and no automated violation is found

## MODIFIED Requirements

### Requirement: A seller sends a draft to the ERP

The portal SHALL offer `Enviar ao ERP` on the seller's draft and send nothing but the order identity, plus the confirmed price quote when confirming changed prices and the review confirmation when the seller ticked it. The control MUST be locked from the first activation until an answer, also after leaving and reopening the order in the same tab. It SHALL be locked with `Adicione um item para enviar.` on an empty draft and while items are being recovered. While items are being saved it SHALL wait, keeping its look and ignoring activations. With `Aguarde salvar ou corrija as quantidades alteradas antes de enviar.`, it SHALL be locked while any quantity field differs from its confirmed quantity, waiting to be saved or invalid, and while a typed quantity is queued or being saved and not confirmed yet; this lock SHALL also apply to confirming prices. While a send runs, `Enviando…` SHALL show and no item SHALL be added, changed or removed. A send MAY take 90 seconds, reading its answer included, before the portal gives up waiting. A successful answer SHALL show `Enviado ao ERP · nº N`; the number SHALL stay visible on that page and after reopening the order in the same tab even when later reads carry no number. After a reload, the portal SHALL show the number the server returns with the order, or `Enviado ao ERP` when it returns none. When the answer says the ERP applied other prices, the portal SHALL also show `O ERP aplicou preços diferentes dos confirmados. O pedido mostra os valores do ERP.`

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
