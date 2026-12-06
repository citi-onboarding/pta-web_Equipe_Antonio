## MODIFIED Requirements

### Requirement: Order editor remains usable across themes and widths

The editor SHALL have labelled controls, text alongside status colors, keyboard access and no horizontal scrolling at phone and desktop widths in light and dark color schemes. Each line's remove button SHALL read `Remover item`, and its accessible name SHALL start with that visible text and name the product: `Remover item: <descrição>`.

#### Scenario: Keyboard and accessibility

- **WHEN** a seller uses the editor with a keyboard at 390 px or 1280 px in light or dark mode
- **THEN** search, quantity, add, change and remove remain operable, warnings have text, the page has no horizontal overflow and automated WCAG 2 A/AA and 2.1 A/AA checks find no violations

#### Scenario: Focus after a change or removal

- **WHEN** a seller changes a line's quantity or removes a line with the keyboard
- **THEN** focus stays on that line's quantity field while and after its quantity is saved, and moves to the item list after a removal

#### Scenario: Remove button names the product

- **WHEN** a seller's draft has a line for product `P00012` described as `Cabo de teste`
- **THEN** the line's button shows `Remover item`, without the product code, and its accessible name is `Remover item: Cabo de teste`
