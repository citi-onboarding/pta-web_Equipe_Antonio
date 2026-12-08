## MODIFIED Requirements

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

## ADDED Requirements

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
