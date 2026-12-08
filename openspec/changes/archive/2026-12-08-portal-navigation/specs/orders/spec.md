## MODIFIED Requirements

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

### Requirement: The finance queue follows the approved board

The finance queue SHALL show `Crédito · pedidos acima do limite` above its title and `Pedidos que passaram do limite do cliente e esperam uma decisão, do mais antigo para o mais novo.` below it, and with sample orders the note `Dados de exemplo · estes pedidos não vêm do servidor.`, as the order list has. Once the queue is read, a line SHALL count the orders as `1 pedido aguardando` or `<n> pedidos aguardando`, beside `Atualizar`. Each order SHALL be one card in a list named `Pedidos aguardando o financeiro`, with the customer's name, `<code> · <seller>`, `Ver pedido`, the waiting time as a status, `Total`, `Disponível` and `Passou` as large figures, a decorative bar that splits the available part from the excess, the `Justificativa`, and the decision controls. The bar SHALL show no available part when the available amount is zero or negative and SHALL stay whole when both amounts are zero.

#### Scenario: Heading and count

- **WHEN** a finance user opens a queue with three orders
- **THEN** the eyebrow and the subtitle appear around the title and `3 pedidos aguardando` appears beside `Atualizar`

#### Scenario: The bar of an order

- **WHEN** an order has R$ 1.800,00 available and passes it by R$ 1.800,00, and another has −R$ 1.200,00 available
- **THEN** the first bar is split in two equal parts and the second has only the excess part
