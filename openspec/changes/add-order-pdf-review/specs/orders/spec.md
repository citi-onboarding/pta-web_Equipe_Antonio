## ADDED Requirements

### Requirement: Review imported PDF lines in the existing draft editor

When a draft has imported lines, its editor SHALL show the source PDF name when carried from the triage, and SHALL list lines with `needs_review` and `not_found` status in document order. Each line SHALL show its status and printed text as inert text, including when it contains markup. The list and statuses MUST be available to a screen reader. A manual order SHALL have no import review panel.

#### Scenario: Mixed PDF draft

- **WHEN** a seller opens a created draft with matched, review and unmatched lines
- **THEN** the editor shows `Rascunho criado a partir de <arquivo>`, the review and unmatched lines in document order, and the normal item and submit controls

#### Scenario: Markup in the PDF

- **WHEN** printed text contains `<script>` or other HTML syntax
- **THEN** the literal text is shown and no element or script is created from it

#### Scenario: Reopen and manual order

- **WHEN** an imported draft is reopened without navigation state
- **THEN** its review and unmatched lines remain visible from the order's imported-line read
- **WHEN** a manual order has no imported lines
- **THEN** no import review panel is shown

#### Scenario: Imported-line read fails

- **WHEN** the imported-line read fails or returns malformed data
- **THEN** the editor announces the missing review data and offers a read retry without inventing line results

#### Scenario: Printed text expired

- **WHEN** imported lines arrive with `printedText` null because the source PDF's retention expired or the PDF was deleted
- **THEN** each review line shows `Texto do PDF não está mais disponível.`, the printed-price notes still appear, and no read error is announced

### Requirement: Printed prices are context only

The editor SHALL show `No PDF: <printed price> · Vale o ERP: <ERP price>` on each draft item whose imported printed unit price differs from the ERP unit price. It MUST use the confirmed order's ERP price, subtotal and total, and MUST NOT submit a printed price.

#### Scenario: Different prices

- **WHEN** an imported item prints 4100 cents and its confirmed order item costs 4490 cents
- **THEN** that item shows `No PDF: R$ 41,00 · Vale o ERP: R$ 44,90` and the subtotal and total use 4490 cents per unit

#### Scenario: Equal or unknown printed price

- **WHEN** the printed price equals the ERP price or is absent
- **THEN** no price difference alert is shown on that item

#### Scenario: Human submission

- **WHEN** the imported draft opens
- **THEN** no submit request occurs until the seller activates the existing submit control
