# sales-dashboard Specification

## Purpose

Show DistriLux managers and finance staff the weekly revenue comparison and the customers with overdue receivables, and show each seller the overdue customers of their own portfolio, using the portal API.

## Requirements

### Requirement: A public build setting chooses sample or real data

The portal SHALL read the public setting `VITE_SALES_DASHBOARD_SOURCE`, whose only accepted values are `example` and `api`, and SHALL use `example` when the setting is absent. A value outside these two SHALL stop the portal at start-up with an error that names the setting. In `example` mode the `/painel` tabs and `/clientes-em-atraso` SHALL show sample data, SHALL send no sales-dashboard request, and SHALL display the notice `Dados de exemplo · os números reais entram quando o servidor estiver pronto` whenever sample figures are on screen. In `api` mode they SHALL request `GET /api/v1/sales-dashboard/weekly-revenue` and `GET /api/v1/sales-dashboard/overdue-customers` with the session token in the `Authorization` header and SHALL NOT display the notice.

#### Scenario: The setting is absent

- **WHEN** the portal is built without `VITE_SALES_DASHBOARD_SOURCE`
- **THEN** it runs in `example` mode.

#### Scenario: The setting has an unknown value

- **WHEN** `VITE_SALES_DASHBOARD_SOURCE` is `real`
- **THEN** reading the environment fails with an error that names `VITE_SALES_DASHBOARD_SOURCE`.

#### Scenario: Sample mode labels the figures

- **WHEN** a manager opens any `/painel` tab, or a seller opens `/clientes-em-atraso`, in `example` mode
- **THEN** sample figures appear together with the sample-data notice and no sales-dashboard request reaches the network.

#### Scenario: Real mode calls the API with the session token

- **WHEN** a manager opens `/painel` in `api` mode
- **THEN** the portal requests both sales-dashboard routes on the API origin with `Authorization: Bearer <session token>`, shows the returned figures, and does not show the sample-data notice.

#### Scenario: Monthly requests follow the selected tab and month

- **WHEN** the user opens the monthly tab and selects a covered month in `api` mode
- **THEN** the portal retrieves the series on activation and then the detail from `GET /api/v1/sales-dashboard/monthly-revenue` and `GET /api/v1/sales-dashboard/monthly-revenue/{month}` respectively, with the session authorization header and without a sample notice. Neither monthly request occurs before it is needed.

#### Scenario: Sample mode labels the monthly series and detail

- **WHEN** the user opens the monthly tab and selects a month in `example` mode
- **THEN** the existing sample notice accompanies the series and detail and no sales-dashboard request reaches the network.

### Requirement: Sample data is fictitious and has the API's shape

Sample data SHALL satisfy the same validation as the real responses of all four routes, SHALL use only invented company and seller names, and SHALL contain no customer name or code taken from the DistriLux spreadsheets or ERP. Sample figures SHALL be internally consistent the way real responses are: each breakdown adds up to the week's total and is ordered from the largest total down, a week's previous total equals the earlier week's total, consecutive weeks differ, each customer's overdue amount is the sum of their receivables, the longest delay is the largest of their receivables' delays, each due date is the reference date minus the days overdue, and customers are ordered by longest delay first. Sample receivable numbers SHALL stay below 1000, far below the numbering of real DistriLux receivables. Sample weekly data SHALL cover the last closed week and the three weeks before it: an earlier week SHALL be refused the way the API refuses a week it does not cover, and the earliest covered sample week SHALL report a previous total of zero, with zero previous totals in its breakdowns.

#### Scenario: Sample data passes the response validation

- **WHEN** the sample weekly revenue for any covered sample week and the sample overdue list are checked against the response validation of the two routes
- **THEN** both are accepted.

#### Scenario: Sample figures add up like real ones

- **WHEN** a sample week and the sample overdue list are inspected
- **THEN** the seller and state breakdowns each add up to the week's total in descending order, and each customer's overdue amount, longest delay, and due dates follow from their receivables, with customers ordered by longest delay first.

#### Scenario: Sample weeks chain together

- **WHEN** two consecutive covered sample weeks are requested
- **THEN** the later week's previous total equals the earlier week's total, and the two week totals differ.

#### Scenario: Sample receivable numbers cannot look real

- **WHEN** the sample overdue list is inspected
- **THEN** every receivable number is below 1000.

#### Scenario: Sample data has a first week

- **WHEN** at 2026-11-30 00:00 in Recife the sample weekly revenue is requested for the week starting 2026-11-02 and for the week starting 2026-10-26
- **THEN** the week of 2026-11-02 is answered with a previous total of zero, and the week of 2026-10-26 is refused as a week without data.

#### Scenario: Monthly sample figures match the real shape

- **WHEN** a sample monthly series and its covered details are inspected
- **THEN** the responses satisfy the same validation as real data. Breakdowns are ordered from largest to smallest and add up to their month total using invented sellers. Prior-year values equal the entries twelve months earlier or are absent for 2025. Categories include Cabos first through September 2026 and are unavailable from October 2026.

#### Scenario: Monthly examples follow the Recife month

- **WHEN** the sample source is requested at 2026-12-01 02:00 UTC, at a March 2027 instant in Recife, or for a detail outside the series
- **THEN** the first series ends in November 2026, the second contains 27 months starting in January 2025, and the out-of-range detail is refused as uncovered. The sample series reports January 1, 2025 as its coverage start, the current month as partial, and 12 pending titles.

### Requirement: A failed or invalid real response never becomes figures

In `api` mode, when a sales-dashboard request fails (network failure, HTTP error, or a body outside the documented response shape), an affected weekly or overdue area SHALL show `Não foi possível carregar os dados.` with a `Tentar novamente` button and SHALL NOT show zeros, previously loaded figures, sample figures, or the sample-data notice in their place. `Tentar novamente` SHALL repeat the request and show the figures when it succeeds. A weekly-revenue answer `400` whose Problem Details body carries `reason` `not_covered` SHALL NOT count as a failure: it SHALL show the no-data state of the selected week, and the request SHALL NOT be repeated automatically. The portal SHALL decide from the `reason` member alone, never from the `detail` text. A `400` without `reason`, or with any other `reason` value, SHALL remain a failure. The monthly series SHALL use `Não foi possível carregar a evolução mensal` and the detail SHALL use `Não foi possível carregar o detalhe do mês`, each with `Tentar de novo`. For monthly detail only, an HTTP 400 with `reason` `not_covered` SHALL show `Sem dados para este mês` without retry. Monthly failures SHALL neither display nor log raw API error content. The affected monthly area SHALL hide failed, invalid, stale, and sample figures and SHALL repeat the request when the user retries an error.

#### Scenario: The API answers with a server error

- **WHEN** the weekly revenue request answers `500` in `api` mode
- **THEN** the Semana tab shows the error message and `Tentar novamente`, and no revenue amount is displayed.

#### Scenario: The API answers outside the contract

- **WHEN** the overdue-customers request answers `200` with `overdueCents` as a string
- **THEN** the overdue list shows the error message and `Tentar novamente` instead of customers.

#### Scenario: Retrying after a failure

- **WHEN** the user selects `Tentar novamente` and the repeated request succeeds
- **THEN** the returned figures replace the error message.

#### Scenario: The API reports a week without data

- **WHEN** the weekly revenue request answers `400` with `reason` `not_covered`
- **THEN** the Semana tab shows `Sem dados para esta semana` without amounts and without `Tentar novamente`, and the request is sent once.

#### Scenario: Another refusal stays an error

- **WHEN** the weekly revenue request answers `400` with `reason` `open`, with no `reason`, or with `reason` `not-covered`, even when its `detail` mentions that the week is not covered
- **THEN** the Semana tab shows `Não foi possível carregar os dados.` with `Tentar novamente`.

#### Scenario: A monthly series request fails

- **WHEN** the monthly series fails on the network or receives HTTP 500 or 403
- **THEN** the monthly series displays its fixed error and retry control without a chart or sample notice. A successful retry displays the chart. The other tabs remain usable.

#### Scenario: A monthly detail request fails

- **WHEN** the selected month's detail receives HTTP 500, HTTP 403, or a 400 with a reason other than `not_covered`
- **THEN** the chart stays available and the detail shows its fixed error and retry control without a refused figure or sample notice. A successful retry shows the detail.

#### Scenario: The API reports a month without data

- **WHEN** detail returns HTTP 400 with `reason: not_covered`
- **THEN** the detail shows `Sem dados para este mês`, the chart stays available, and exactly one request is sent without a retry control.

#### Scenario: Monthly data violates the contract

- **WHEN** a series has invalid month syntax, fractional or string cents, missing keys, an empty or unordered month list, or a final month inconsistent with the declared current month, or a detail has an invalid shape or returns a different month
- **THEN** the affected area shows its fixed error without rendering invalid values.

#### Scenario: The monthly series omits a calendar month

- **WHEN** the series begins after January 2025 or skips a month before the declared current month, even if the remaining months are in order
- **THEN** the monthly tab shows `Não foi possível carregar a evolução mensal` and `Tentar de novo` without a chart, figure, or data table.

#### Scenario: The monthly series contradicts the revenue calendar

- **WHEN** the series marks the current month as closed, starts coverage before January 2025, supplies a total before the first covered month, omits a covered total, or gives a prior-year amount different from the total for that earlier month (including a missing earlier total)
- **THEN** the monthly tab shows `Não foi possível carregar a evolução mensal` and `Tentar de novo` without a chart, figure, or data table.

#### Scenario: The API attaches sensitive error content

- **WHEN** a failed monthly series or detail response contains arbitrary text in the title, detail, message, or extra fields
- **THEN** none of that content is displayed or written to the console.

### Requirement: The Semana tab compares the selected week with the previous one

`/painel` SHALL open on the `Semana` tab and SHALL show, for the selected week: its dates as `dd/mm/aaaa a dd/mm/aaaa`; `Faturamento da semana` with the week's total; `Semana anterior (dd/mm a dd/mm)`, dated from the response's `previousWeek` and with both years when the range crosses a year boundary, with the previous week's total and the change; and the lists `Por vendedor` and `Por estado` with each entry's total for the selected week, in the order the API returns them. Outside the tabs and the week navigation, above them, `/painel` SHALL show a `Clientes em atraso hoje` card with the number of customers in the overdue list and that list's own `Posição em dd/mm/aaaa`; changing the week SHALL NOT change or re-request it. Without a selection the tab SHALL show the last closed week (Monday to Sunday in Recife time). A week whose total is zero SHALL show `R$ 0,00`; empty lists SHALL show `Sem faturamento nesta semana.`

#### Scenario: A manager opens the dashboard

- **WHEN** a manager opens `/painel` and the API returns the week 23/11/2026 to 29/11/2026
- **THEN** the Semana tab is selected, the request carries no `weekStart`, and the page shows `23/11/2026 a 29/11/2026`, both totals in reais, the change, the overdue-customer count, and the seller and state lists in the returned order.

#### Scenario: A finance user opens the dashboard

- **WHEN** a finance user opens `/painel`
- **THEN** the same three tabs appear and the same weekly figures are available.

#### Scenario: Comparison and overdue position dates describe different periods

- **WHEN** the selected week changes and the dashboard has an overdue list dated independently of that week
- **THEN** the comparison card shows the `previousWeek` dates, including both years if its range crosses a year boundary, and the overdue count cites the list's own `asOf` date. An unsuccessful overdue request displays no overdue count or position date.

#### Scenario: The overdue count is today's position, outside the week

- **WHEN** a manager opens `/painel` and moves to the previous week
- **THEN** `Clientes em atraso hoje` with `Posição em dd/mm/aaaa` appears above the tabs, outside the Semana panel and its week navigation, and keeps the same count and date without a new overdue request.

#### Scenario: A week without revenue

- **WHEN** the selected week's total is `0` and `bySeller` and `byState` are empty
- **THEN** `Faturamento da semana` shows `R$ 0,00` and both lists show `Sem faturamento nesta semana.`

### Requirement: The weekly change uses one decimal, an arrow, and a sign

The change SHALL be computed from the two totals in cents as `(week − previous) ÷ previous × 100`, rounded to one decimal with halves away from zero, and SHALL be shown as an arrow, a signed percentage, and the signed difference in reais: `▲ +14,5% · +R$ 23.300,00` for a rise, `▼ −3,2% · −R$ 967,50` for a fall, and `■ 0,0% · sem variação` when the difference is zero cents. The arrow and sign SHALL follow the sign of the difference in cents even when the rounded percentage is `0,0`. The change's accessible name SHALL start with `Alta de`, `Queda de`, or `Sem variação`. When the previous week's total is zero, the change SHALL read `sem faturamento na semana anterior` with no percentage. The change SHALL NOT rely on color alone.

#### Scenario: Revenue rose

- **WHEN** the week totals 18450000 cents and the previous week 16120000 cents
- **THEN** the change reads `▲ +14,5% · +R$ 23.300,00` and its accessible name starts with `Alta de`.

#### Scenario: Revenue fell

- **WHEN** the week totals 2903250 cents and the previous week 3000000 cents
- **THEN** the change reads `▼ −3,2% · −R$ 967,50` and its accessible name starts with `Queda de`.

#### Scenario: Half-way percentages round away from zero

- **WHEN** the week totals 10025 cents against 10000 cents (exactly +0,25%), and in another week 9975 cents against 10000 cents (exactly −0,25%)
- **THEN** the changes read `▲ +0,3%` and `▼ −0,3%` respectively.

#### Scenario: Revenue did not change

- **WHEN** both totals are 500000 cents
- **THEN** the change reads `■ 0,0% · sem variação` and its accessible name starts with `Sem variação`.

#### Scenario: A tiny rise rounds to zero percent

- **WHEN** the week totals 10000100 cents and the previous week 10000000 cents
- **THEN** the change reads `▲ +0,0% · +R$ 1,00`.

#### Scenario: A very large rise groups thousands

- **WHEN** the week totals 1235500 cents and the previous week 1000 cents
- **THEN** the change reads `▲ +123.450,0% · +R$ 12.345,00`, with the percentage's thousands grouped.

#### Scenario: The previous week had no revenue

- **WHEN** the previous week's total is `0`
- **THEN** the change reads `sem faturamento na semana anterior`, with no percentage and no `Infinity` or `NaN`.

### Requirement: Arrows select another closed week within the supported range

The Semana tab SHALL offer `Semana anterior` and `Próxima semana` buttons. Each SHALL select the Monday 7 calendar days before or after the selected week's Monday, request that week with `weekStart=YYYY-MM-DD`, and update the dates and figures. `Próxima semana` SHALL be disabled while the selected week is the last closed week. `Semana anterior` SHALL be disabled while the selected week is answered as a week without data (`reason` `not_covered`); the portal SHALL NOT hold a fixed earliest week. A week without data SHALL show its dates with `Sem dados para esta semana`. While a newly selected week loads, the page SHALL NOT show another week's figures under the new week's dates, a response for an earlier selection SHALL NOT replace the current one, and a failed week SHALL NOT show its dates next to the error. The limit of `Próxima semana` SHALL follow the latest answer to the request without `weekStart`, so a week that closes while the page is open becomes reachable without reloading. In `example` mode the last closed week SHALL be computed from the current instant in Recife time (UTC−03:00).

#### Scenario: Going back one week

- **WHEN** the selected week is 23/11/2026 to 29/11/2026 and the user selects `Semana anterior`
- **THEN** the request carries `weekStart=2026-11-16` and the page shows `16/11/2026 a 22/11/2026` with that week's figures.

#### Scenario: The last closed week cannot be passed

- **WHEN** the selected week is the last closed week
- **THEN** `Próxima semana` is disabled.

#### Scenario: Weeks before 12/10/2026 are reachable

- **WHEN** the selected week starts on 2026-10-12 and the API answers the week of 2026-10-05 with figures
- **THEN** `Semana anterior` is enabled, selecting it requests `weekStart=2026-10-05`, and the page shows `05/10/2026 a 11/10/2026` with that week's figures.

#### Scenario: The earliest week cannot be passed

- **WHEN** the user selects `Semana anterior` and the API answers that week with `400` and `reason` `not_covered`
- **THEN** the page shows that week's dates and `Sem dados para esta semana`, `Semana anterior` is disabled and no request with an earlier `weekStart` is sent, and `Próxima semana` returns to the later week with its figures.

#### Scenario: Weeks across a month and a year boundary

- **WHEN** the user goes back from the week starting 2026-12-07 and, separately, forward from the week starting 2026-12-28
- **THEN** the selected weeks start on 2026-11-30 and on 2027-01-04.

#### Scenario: Sunday night in Recife still belongs to the open week

- **WHEN** the portal runs in `example` mode at 2026-11-29 22:00 in Recife (2026-11-30 01:00 UTC)
- **THEN** the last closed week is 16/11/2026 to 22/11/2026.

#### Scenario: Monday in Recife closes the previous week

- **WHEN** the portal runs in `example` mode at 2026-11-30 00:00 in Recife
- **THEN** the last closed week is 23/11/2026 to 29/11/2026.

#### Scenario: Sample mode stops at its first week

- **WHEN** the portal runs in `example` mode and the user selects `Semana anterior` four times from the last closed week
- **THEN** the page shows the fifth week's dates with `Sem dados para esta semana` and `Semana anterior` disabled.

#### Scenario: A slow response for an abandoned week

- **WHEN** the user selects `Semana anterior` twice quickly and the response for the first selection arrives after the response for the second
- **THEN** the page keeps showing the second selection's dates and figures.

#### Scenario: The last closed week advances while the dashboard stays open

- **WHEN** a new response to the request without `weekStart` returns a newer closed week
- **THEN** the arrow limit follows that week, so moving back and then forward reaches it again.

#### Scenario: An explicitly selected week cannot load

- **WHEN** its request fails
- **THEN** the weekly error is shown without the requested range, and the navigation still lets the user return to the last closed week.

### Requirement: The manager's overdue tab lists every portfolio with a seller filter

The `Clientes em atraso` tab of `/painel` SHALL show the reference date `Posição em dd/mm/aaaa` from the API and a table with the columns Cliente, Vendedor, Valor vencido, and Maior atraso, one row per customer, in the order the API returns them (longest delay first). Maior atraso SHALL read `1 dia` or `<n> dias`. A seller filter SHALL default to `Todas as carteiras` and SHALL list each seller present in the list once, in alphabetical order; choosing a seller SHALL show only that seller's customers in the same relative order. Each row SHALL expand and collapse, by pointer and keyboard, to list the customer's overdue receivables with number, amount, due date as `dd/mm/aaaa`, and days overdue, and SHALL expose whether it is expanded. An empty list SHALL show `Nenhum cliente em atraso.`. Only present sellers are offered; when a refreshed list no longer contains the chosen seller, the filter SHALL return to `Todas as carteiras` and show every customer, never an empty table.

#### Scenario: A manager opens the overdue tab

- **WHEN** a manager selects the `Clientes em atraso` tab and the API returns three customers from two sellers
- **THEN** three rows appear in the returned order with the four columns, and the filter shows `Todas as carteiras` followed by the two sellers alphabetically.

#### Scenario: Filtering by seller

- **WHEN** the manager chooses one of the sellers in the filter
- **THEN** only that seller's customers remain, in the returned relative order, and choosing `Todas as carteiras` shows all three again.

#### Scenario: The chosen seller leaves the list on refresh

- **WHEN** the manager has chosen a seller and the list is fetched again without any customer of that seller
- **THEN** the filter shows `Todas as carteiras` and every customer of the refreshed list appears, and a later refresh that includes that seller again does not reselect them.

#### Scenario: Expanding a customer's receivables

- **WHEN** the manager activates a customer row with the keyboard
- **THEN** the row reports itself as expanded and lists each overdue receivable with number, amount in reais, due date such as `24/10/2026`, and days overdue; activating it again collapses it.

#### Scenario: No customer is overdue

- **WHEN** the API returns an empty `customers` list
- **THEN** the tab shows `Nenhum cliente em atraso.` and the Semana tab's overdue count shows `0`.

### Requirement: The seller sees their own overdue customers without seller controls

`/clientes-em-atraso` SHALL show the heading `Clientes em atraso`, above it `Cobrança · situação em dd/mm` with the list's reference date (the current day in Recife while the list is loading or has failed), and, when the list has customers, the subtitle `<n> clientes da sua carteira têm títulos vencidos, somando <total>. O atraso mais antigo vem primeiro.` (`1 cliente da sua carteira tem títulos vencidos, …` for one), where the total is the sum of the customers' overdue amounts. It SHALL use the list the API returns for the signed-in seller in its order, without a seller name and without the seller filter. Each customer SHALL be one expandable entry with the company name, the number of overdue titles as `1 título` or `<n> títulos`, the longest delay as `há 1 dia` or `há <n> dias`, and the customer's total overdue. An entry SHALL expand and collapse by pointer and keyboard, SHALL expose whether it is expanded, and SHALL list when expanded each overdue title as `Título <number> · venceu em dd/mm/aaaa (há <n> dias)` with its amount. An empty list SHALL show `Nenhum cliente em atraso.`. The manager's list on `/painel` SHALL keep its columns. In `example` mode the page SHALL show a single fictitious seller's portfolio, never customers of other sample sellers.

#### Scenario: A seller opens their overdue list

- **WHEN** a seller opens `/clientes-em-atraso` and the API returns two customers
- **THEN** both entries appear in the returned order with the name, the number of titles, the longest delay and the total, collapsed, and neither a seller name nor a seller filter is present
- **AND** `Cobrança · situação em` with the list's date appears above the heading, and the subtitle states that two customers of the seller's portfolio have overdue titles and their total

#### Scenario: A seller expands a customer

- **WHEN** the seller activates an entry with the keyboard
- **THEN** the entry reports itself as expanded and lists each overdue title with number, due date, days overdue and amount in reais; activating it again collapses it

#### Scenario: The sample seller list holds one portfolio

- **WHEN** a seller opens `/clientes-em-atraso` in `example` mode
- **THEN** only the customers of one fictitious seller appear, while the manager's sample list on `/painel` keeps every sample portfolio.

### Requirement: Each area shows loading, empty, and error states

While a request is pending, the affected area SHALL show `Carregando…` announced as a status. The weekly figures, the `Clientes em atraso hoje` card, the overdue tab, the monthly series, the selected month's detail, and the seller page SHALL each show their own loading, empty, and error states, so that a failure of one request does not hide the figures of the other.

#### Scenario: Data is loading

- **WHEN** the weekly revenue request has not answered yet
- **THEN** the Semana tab shows `Carregando…` as a status and no amount.

#### Scenario: Only the overdue request fails

- **WHEN** the weekly revenue request succeeds and the overdue-customers request fails
- **THEN** the weekly figures appear and the `Clientes em atraso hoje` card shows the error message with `Tentar novamente`.

#### Scenario: Only the detail is still loading

- **WHEN** a covered month is selected and detail has not answered
- **THEN** the chart remains visible, the detail announces `Carregando…`, and the new selection shows no other month's detail.

### Requirement: Figures from one session are not shown in another

Sales-dashboard figures SHALL be held only in memory for the current session and SHALL NOT be written to browser storage. After sign-out, after a sales-dashboard request is rejected with `401`, or when another user signs in, figures loaded before SHALL NOT be displayed, including while new requests are pending and after navigating or retrying.

#### Scenario: A rejected session hides the loaded figures

- **WHEN** a manager has the Semana tab loaded and a later sales-dashboard request answers `401`
- **THEN** the previously loaded figures disappear and the error state is shown.

#### Scenario: Another user signs in on the same tab

- **WHEN** a manager loads `/painel`, selects `Sair`, and a finance user signs in and opens `/painel` while the new requests are still pending
- **THEN** none of the manager's figures appear and the page shows `Carregando…` until the finance user's figures arrive.

#### Scenario: Nothing is stored in the browser

- **WHEN** the dashboard has loaded in either mode
- **THEN** neither `localStorage` nor `sessionStorage` contains any sales-dashboard figure.

#### Scenario: A rejected monthly detail session hides the dashboard

- **WHEN** a signed-in user has loaded the series and the detail request receives HTTP 401
- **THEN** the existing session invalidation ends the session, loaded figures disappear, and neither local nor session storage contains any of the figures.

### Requirement: Money and dates are presented in Brazilian format

Amounts in cents SHALL be shown in reais as `R$ 1.234,56`, with negative amounts preceded by the minus sign `−` (U+2212), the same sign the weekly change uses, and with tabular figures. Civil dates sent as `YYYY-MM-DD` SHALL be shown as `dd/mm/aaaa` with the same calendar day whatever the browser's time zone. Calendar months sent as `YYYY-MM` SHALL be displayed as a Brazilian Portuguese abbreviation and year, independent of the browser time zone.

#### Scenario: Negative and large amounts

- **WHEN** amounts of `123456`, `-98765`, and `0` cents are shown
- **THEN** they read `R$ 1.234,56`, `−R$ 987,65`, and `R$ 0,00`.

#### Scenario: A due date in a western time zone

- **WHEN** the browser time zone is UTC−10:00 and a receivable is due on `2026-10-24`
- **THEN** its due date reads `24/10/2026`.

#### Scenario: A calendar month stays in its year and month

- **WHEN** the portal presents `2026-03`
- **THEN** it reads `mar/2026`.

### Requirement: Both pages are accessible at phone and desktop widths

The three tabs, month controls, the week arrows, the seller filter, and the expandable rows SHALL be operable by keyboard with visible focus and labels, both pages SHALL report no automated accessibility violations in light and dark color schemes, and at a viewport width of 390 px they SHALL not scroll horizontally.

#### Scenario: Keyboard and accessibility check

- **WHEN** an automated browser test opens `/painel` (all three tabs) and `/clientes-em-atraso` in light and dark schemes at 390 and 1280 px
- **THEN** axe reports no violations, every control is reachable by keyboard, and the page width does not exceed the viewport at 390 px.

#### Scenario: The monthly chart fits the dashboard at phone and desktop widths

- **WHEN** a manager opens the monthly tab at 390 and 1280 px in both themes, a finance user opens the tab, and a seller attempts to open `/painel`
- **THEN** the chart and keyboard detail selection are usable in all manager viewports, axe reports no violations, the page does not overflow, and the current month is initially visible inside the chart's own scrolling region at 390 px. Finance can open the tab and the seller is refused access.

### Requirement: Both dashboard tabs control a panel

All three tabs SHALL control a panel. Each tab SHALL identify its own panel, and each panel SHALL identify its tab. Only the active panel SHALL be exposed to assistive technology and keyboard focus.

#### Scenario: Switching panels with the arrow keys

- **WHEN** a manager moves focus from the week tab to the overdue tab using an arrow key
- **THEN** focus follows the selected tab, the original panel remains hidden with a valid ID, and the overdue panel becomes available in the keyboard order.

#### Scenario: The monthly tab exposes its own panel

- **WHEN** a manager switches to the monthly tab with an arrow key
- **THEN** the monthly tab and panel identify each other, focus follows the active tab, and the other two panels are hidden from keyboard navigation and assistive technology.

### Requirement: The monthly tab compares revenue with the same month of the previous year

The monthly tab SHALL display one entry for every calendar month from January 2025 to the current Recife month, in chronological order. Uncovered months SHALL keep their own entry. The tab SHALL show the returned values side by side with a legend and an equivalent accessible table. All values SHALL share a scale that represents negative amounts below zero and remains valid when all amounts are zero. A missing total SHALL show the visible label `sem dados` and SHALL NOT draw a current value. An absent prior-year value SHALL NOT draw a comparison. When the current month is flagged partial it SHALL use a lighter fill and the visible label `parcial`. A coverage start after the first day of its month SHALL appear as `Dados a partir de dd/mm/aaaa`.

#### Scenario: The monthly tab opens before any month is selected

- **WHEN** a manager opens the monthly tab in December 2026
- **THEN** it shows 24 months, January year labels, both series in the legend, December 2026 marked `parcial`, and the hint `Escolha um mês para ver o detalhe.`

#### Scenario: Current and earlier values share the chart scale

- **WHEN** a month has values for both series
- **THEN** both values have proportional bars and appear in the table with month and situation.

#### Scenario: Missing values differ from covered zero and coverage can start mid-month

- **WHEN** the response includes missing current or prior-year values, a covered zero and a coverage start in the middle of a month
- **THEN** each missing current amount has a visible `sem dados` label and the month control announces it. Each missing value has no bar, covered zero reads `R$ 0,00`, and the coverage start note appears. Coverage beginning on day 01 has no note.

#### Scenario: The chart accepts negative and zero series

- **WHEN** the series includes a negative reversal or all amounts are zero
- **THEN** reversals extend below the zero baseline and both charts render with finite dimensions.

### Requirement: A covered month can be selected without relying on the chart image

The chart SHALL have an accessible image name and no focusable descendant. A named group SHALL let users focus months with Left, Right, Home and End from one Tab stop, scroll the focused month into view, and select a covered month with Enter, Space, or click. A click on a covered bar SHALL also select it. The month control SHALL announce its month, amount or `sem dados`, and partial state, and expose its pressed state. An uncovered month SHALL be focusable but SHALL NOT be selected or request detail.

#### Scenario: Keyboard and pointer select a covered month

- **WHEN** the user tabs to the group, navigates to March 2026, activates it, then clicks another month button and a covered bar
- **THEN** each activation opens the corresponding detail, marks selection and preserves month-button focus during keyboard use.

#### Scenario: An uncovered month cannot be activated

- **WHEN** the user focuses `sem dados` and tries to select it
- **THEN** no detail request is sent and the selection remains as it was.

### Requirement: The detail shows the source totals and breakdowns for the selected month

The detail SHALL announce the selected month's returned total and partial state. It SHALL show the prior-year amount only when the series supplies one. The seller and product category lists SHALL preserve the returned order, name and formatted amount, with decorative bars scaled to the greatest positive amount in each list and zero width for negative values. An empty list SHALL read `Sem faturamento neste mês.` A null category list SHALL read `Categoria disponível só até set/2026: os itens dos pedidos do ERP ainda não são copiados`. The screen SHALL NOT derive any total from the lists. The loaded detail SHALL be announced politely without moving focus. The selection SHALL survive switching tabs, and a slow response for a previous selection SHALL NOT replace the current detail.

#### Scenario: Source figures are authoritative

- **WHEN** March 2026 returns a total of 39815000 cents and a prior-year comparison while the returned breakdowns do not sum to that total
- **THEN** the detail reads `mar/2026: R$ 398.150,00`, shows the comparison below it and shows both lists in returned order, including any negative value as text with a zero-width bar.

#### Scenario: Categories are unavailable or a list is empty

- **WHEN** a selected month has a null category list, an empty breakdown list, or no earlier comparison figure
- **THEN** it shows the applicable category or no-revenue message and omits the absent comparison amount.

#### Scenario: The user's current selection owns the detail

- **WHEN** the user selects A and quickly selects B, receives A late, changes tabs and returns, or selects a cached month again
- **THEN** only the active month's detail appears, the selection survives tab switches, and there is only one rendered detail.

### Requirement: Pending history is disclosed before the monthly chart

A positive pending count SHALL show above the chart with Portuguese singular or plural wording. A count of zero or null SHALL show no pending notice.

#### Scenario: The history load reports pending titles

- **WHEN** the count is 12, 1, 0 or null
- **THEN** 12 displays `12 títulos da planilha ficaram pendentes; meses antigos podem estar abaixo do real`, 1 displays `1 título da planilha ficou pendente; meses antigos podem estar abaixo do real`, and 0 and null show no notice.
