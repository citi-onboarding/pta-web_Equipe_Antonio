## MODIFIED Requirements

### Requirement: The Semana tab compares the selected week with the previous one

`/painel` SHALL open on the `Semana` tab and SHALL show, for the selected week: its dates as `dd/mm/aaaa a dd/mm/aaaa`; `Faturamento da semana` with the week's total; `Semana anterior (dd/mm a dd/mm)`, dated from the response's `previousWeek` and with both years when the range crosses a year boundary, with the previous week's total and the change; and the lists `Por vendedor` and `Por estado` with each entry's total for the selected week, in the order the API returns them. Outside the tabs and the week navigation, above them, `/painel` SHALL show a `Clientes em atraso hoje` card with the number of customers in the overdue list and that list's own `Posição em dd/mm/aaaa`; changing the week SHALL NOT change or re-request it. Without a selection the tab SHALL show the last closed week (Monday to Sunday in Recife time). A week whose total is zero SHALL show `R$ 0,00`; empty lists SHALL show `Sem faturamento nesta semana.`

#### Scenario: A manager opens the dashboard

- **WHEN** a manager opens `/painel` and the API returns the week 23/11/2026 to 29/11/2026
- **THEN** the Semana tab is selected, the request carries no `weekStart`, and the page shows `23/11/2026 a 29/11/2026`, both totals in reais, the change, the overdue-customer count, and the seller and state lists in the returned order.

#### Scenario: A finance user opens the dashboard

- **WHEN** a finance user opens `/painel`
- **THEN** the same two tabs and figures appear.

#### Scenario: Comparison and overdue position dates describe different periods

- **WHEN** the selected week changes and the dashboard has an overdue list dated independently of that week
- **THEN** the comparison card shows the `previousWeek` dates, including both years if its range crosses a year boundary, and the overdue count cites the list's own `asOf` date. An unsuccessful overdue request displays no overdue count or position date.

#### Scenario: The overdue count is today's position, outside the week

- **WHEN** a manager opens `/painel` and moves to the previous week
- **THEN** `Clientes em atraso hoje` with `Posição em dd/mm/aaaa` appears above the tabs, outside the Semana panel and its week navigation, and keeps the same count and date without a new overdue request.

#### Scenario: A week without revenue

- **WHEN** the selected week's total is `0` and `bySeller` and `byState` are empty
- **THEN** `Faturamento da semana` shows `R$ 0,00` and both lists show `Sem faturamento nesta semana.`

### Requirement: Each area shows loading, empty, and error states

While a request is pending, the affected area SHALL show `Carregando…` announced as a status. The weekly figures, the `Clientes em atraso hoje` card, the overdue tab, and the seller page SHALL each show their own loading, empty, and error states, so that a failure of one request does not hide the figures of the other.

#### Scenario: Data is loading

- **WHEN** the weekly revenue request has not answered yet
- **THEN** the Semana tab shows `Carregando…` as a status and no amount.

#### Scenario: Only the overdue request fails

- **WHEN** the weekly revenue request succeeds and the overdue-customers request fails
- **THEN** the weekly figures appear and the `Clientes em atraso hoje` card shows the error message with `Tentar novamente`.
