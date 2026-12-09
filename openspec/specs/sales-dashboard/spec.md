# sales-dashboard Specification

## Purpose

Show DistriLux managers and finance staff the weekly revenue comparison and the customers with overdue receivables, and show each seller the overdue customers of their own portfolio, using the portal API.

## Requirements

### Requirement: A public build setting chooses sample or real data

The portal SHALL read the public setting `VITE_SALES_DASHBOARD_SOURCE`, whose only accepted values are `example` and `api`, and SHALL use `example` when the setting is absent. A value outside these two SHALL stop the portal at start-up with an error that names the setting. In `example` mode `/painel` and `/clientes-em-atraso` SHALL show sample data, SHALL send no sales-dashboard request, and SHALL display the notice `Dados de exemplo · os números reais entram quando o servidor estiver pronto` whenever sample figures are on screen. In `api` mode `/painel` SHALL request `GET /api/v1/sales-dashboard/weekly-revenue`, `GET /api/v1/sales-dashboard/overdue-customers` and `GET /api/v1/sales-dashboard/monthly-revenue` when it opens, and `GET /api/v1/sales-dashboard/monthly-revenue/{month}` only after a month is selected, all with the session token in the `Authorization` header, and SHALL NOT display the notice.

#### Scenario: The setting is absent

- **WHEN** the portal is built without `VITE_SALES_DASHBOARD_SOURCE`
- **THEN** it runs in `example` mode.

#### Scenario: The setting has an unknown value

- **WHEN** `VITE_SALES_DASHBOARD_SOURCE` is `real`
- **THEN** reading the environment fails with an error that names `VITE_SALES_DASHBOARD_SOURCE`.

#### Scenario: Sample mode labels the figures

- **WHEN** a manager opens `/painel`, or a seller opens `/clientes-em-atraso`, in `example` mode
- **THEN** sample figures appear together with the sample-data notice and no sales-dashboard request reaches the network.

#### Scenario: Real mode calls the API with the session token

- **WHEN** a manager opens `/painel` in `api` mode
- **THEN** the portal requests the weekly, overdue and monthly routes on the API origin with `Authorization: Bearer <session token>`, shows the returned figures, and does not show the sample-data notice.

#### Scenario: Monthly requests follow the page and the selected month

- **WHEN** the user opens `/painel` and selects a covered month in `api` mode
- **THEN** the series is requested when the page opens and the detail only after the selection, both with the session authorization header and without a sample notice.

#### Scenario: Sample mode labels the monthly series and detail

- **WHEN** the user selects a month in `example` mode
- **THEN** the existing sample notice accompanies the series and detail and no sales-dashboard request reaches the network.

### Requirement: Sample data is fictitious and has the API's shape

Sample data SHALL satisfy the same validation as the real responses of all four routes, SHALL use only invented company and seller names, and SHALL contain no customer name or code taken from the DistriLux spreadsheets or ERP. Sample figures SHALL be internally consistent the way real responses are: each breakdown adds up to the week's total and is ordered from the largest total down, a week's previous total equals the earlier week's total, consecutive weeks differ, each customer's overdue amount is the sum of their receivables, the longest delay is the largest of their receivables' delays, each due date is the reference date minus the days overdue, and customers are ordered by longest delay first. Sample receivable numbers SHALL stay below 1000, far below the numbering of real DistriLux receivables. Sample weekly data SHALL cover the last closed week and the thirteen weeks before it: an earlier week SHALL be refused the way the API refuses a week it does not cover, and the earliest covered sample week SHALL report a previous total of zero, with zero previous totals in its breakdowns.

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

- **WHEN** at 2026-11-30 00:00 in Recife the sample weekly revenue is requested for the week starting 2026-08-24 and for the week starting 2026-08-17
- **THEN** the week of 2026-08-24 is answered with a previous total of zero, and the week of 2026-08-17 is refused as a week without data.

#### Scenario: Monthly sample figures match the real shape

- **WHEN** a sample monthly series and its covered details are inspected
- **THEN** the responses satisfy the same validation as real data. Breakdowns are ordered from largest to smallest and add up to their month total using invented sellers. Prior-year values equal the entries twelve months earlier or are absent for 2025. Categories include Cabos first through September 2026 and are unavailable from October 2026.

#### Scenario: Monthly examples follow the Recife month

- **WHEN** the sample source is requested at 2026-12-01 02:00 UTC, at a March 2027 instant in Recife, or for a detail outside the series
- **THEN** the first series ends in November 2026, the second contains 27 months starting in January 2025, and the out-of-range detail is refused as uncovered. The sample series reports January 1, 2025 as its coverage start, the current month as partial, and 12 pending titles.

### Requirement: A failed or invalid real response never becomes figures

In `api` mode, when a sales-dashboard request fails (network failure, HTTP error, or a body outside the documented response shape), no figure SHALL be shown in its place: no zero, no previously loaded figure, no sample figure and no sample notice. The selected week's indicator, `Análise de vendas`, `Hoje · em atraso` and `Clientes em atraso` SHALL show `Não foi possível carregar os dados.` with a `Tentar novamente` button that repeats the request and shows the figures when it succeeds. A weekly-revenue answer `400` whose Problem Details body carries `reason` `not_covered` SHALL NOT count as a failure: it SHALL mean that the requested week has no data, and the request SHALL NOT be repeated automatically. The portal SHALL decide from the `reason` member alone, never from the `detail` text. A `400` without `reason`, or with any other `reason` value, SHALL remain a failure. The chart's failures follow "The weekly chart shows thirteen closed weeks without inventing one". The monthly series SHALL use `Não foi possível carregar a evolução mensal` and the detail SHALL use `Não foi possível carregar o detalhe do mês`, each with `Tentar de novo`. For monthly detail only, an HTTP 400 with `reason` `not_covered` SHALL show `Sem dados para este mês` without retry. Monthly failures SHALL neither display nor log raw API error content. The affected monthly area SHALL hide failed, invalid, stale, and sample figures and SHALL repeat the request when the user retries an error.

#### Scenario: The API answers with a server error

- **WHEN** the request for the selected week answers `500` in `api` mode
- **THEN** the revenue indicator and `Análise de vendas` show the error message and `Tentar novamente`, and no amount of that week is displayed.

#### Scenario: The API answers outside the contract

- **WHEN** the overdue-customers request answers `200` with `overdueCents` as a string
- **THEN** `Hoje · em atraso` and `Clientes em atraso` show the error message and `Tentar novamente` instead of customers.

#### Scenario: Retrying after a failure

- **WHEN** the user selects `Tentar novamente` and the repeated request succeeds
- **THEN** the returned figures replace the error message.

#### Scenario: The API reports a week without data

- **WHEN** the request for the selected week answers `400` with `reason` `not_covered`
- **THEN** the revenue indicator and `Análise de vendas` show `Sem dados para esta semana` without amounts and without `Tentar novamente`, and the request is sent once.

#### Scenario: Another refusal stays an error

- **WHEN** the request for the selected week answers `400` with `reason` `open`, with no `reason`, or with `reason` `not-covered`, even when its `detail` mentions that the week is not covered
- **THEN** the revenue indicator shows `Não foi possível carregar os dados.` with `Tentar novamente`.

#### Scenario: A monthly series request fails

- **WHEN** the monthly series fails on the network or receives HTTP 500 or 403
- **THEN** the monthly section displays its fixed error and retry control without a chart or sample notice. A successful retry displays the chart. The rest of the page remains usable.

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
- **THEN** the monthly section shows `Não foi possível carregar a evolução mensal` and `Tentar de novo` without a chart, figure, or data table.

#### Scenario: The monthly series contradicts the revenue calendar

- **WHEN** the series marks the current month as closed, starts coverage before January 2025, supplies a total before the first covered month, omits a covered total, or gives a prior-year amount different from the total for that earlier month (including a missing earlier total)
- **THEN** the monthly section shows `Não foi possível carregar a evolução mensal` and `Tentar de novo` without a chart, figure, or data table.

#### Scenario: The API attaches sensitive error content

- **WHEN** a failed monthly series or detail response contains arbitrary text in the title, detail, message, or extra fields
- **THEN** none of that content is displayed or written to the console.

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

While a request is pending, the affected area SHALL show `Carregando…` announced as a status. The weekly chart, the revenue indicator, `Hoje · em atraso`, `Análise de vendas`, `Clientes em atraso`, the monthly series, the selected month's detail, and the seller page SHALL each show their own loading, empty, and error states, so that a failure of one request does not hide the figures of another.

#### Scenario: Data is loading

- **WHEN** the weekly revenue requests have not answered yet
- **THEN** the chart and the revenue indicator show `Carregando…` as a status and no amount.

#### Scenario: Only the overdue request fails

- **WHEN** the weekly revenue requests succeed and the overdue-customers request fails
- **THEN** the chart, the revenue indicator and `Análise de vendas` show their figures, and `Hoje · em atraso` and `Clientes em atraso` show the error message with `Tentar novamente`.

#### Scenario: Only the detail is still loading

- **WHEN** a covered month is selected and detail has not answered
- **THEN** the chart remains visible, the detail announces `Carregando…`, and the new selection shows no other month's detail.

### Requirement: Figures from one session are not shown in another

Sales-dashboard figures SHALL be held only in memory for the current session and SHALL NOT be written to browser storage. After sign-out, after a sales-dashboard request is rejected with `401`, or when another user signs in, figures loaded before SHALL NOT be displayed, including while new requests are pending and after navigating or retrying.

#### Scenario: A rejected session hides the loaded figures

- **WHEN** a manager has the dashboard loaded and a later sales-dashboard request answers `401`
- **THEN** the previously loaded figures of that area disappear and the error state is shown.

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

The week bars, the chart's arrows, the month controls, the `Ver lista` and `Ver tudo` controls, the windows with their filters, `Ver títulos` and `Ver todos` controls, and the seller page's expandable entries SHALL be operable by keyboard with visible focus and labels. Both pages SHALL report no automated accessibility violations in light and dark color schemes, also with each window open, and at a viewport width of 390 px they SHALL not scroll horizontally; a chart or table wider than the screen SHALL scroll inside its own area.

#### Scenario: Keyboard and accessibility check

- **WHEN** an automated browser test opens `/painel` with each window open and `/clientes-em-atraso` in light and dark schemes at 390 and 1280 px
- **THEN** axe reports no violations, every control is reachable by keyboard, and the page width does not exceed the viewport at 390 px.

#### Scenario: The monthly chart fits the dashboard at phone and desktop widths

- **WHEN** a manager opens `/painel` at 390 and 1280 px in both themes, a finance user opens it, and a seller attempts to open `/painel`
- **THEN** the weekly bars and the monthly chart are usable by keyboard in all manager viewports, axe reports no violations, the page does not overflow, and the newest week and the current month are initially visible inside their charts' own scrolling regions at 390 px. Finance can open the page and the seller is refused access.

### Requirement: A covered month can be selected without relying on the chart image

The chart SHALL have an accessible image name and no focusable descendant. A named group SHALL let users focus months with Left, Right, Home and End from one Tab stop, scroll the focused month into view, and select a covered month with Enter, Space, or click. A click on a covered bar SHALL also select it. The month control SHALL announce its month, amount or `sem dados`, and partial state, and expose its pressed state. An uncovered month SHALL be focusable but SHALL NOT be selected or request detail.

#### Scenario: Keyboard and pointer select a covered month

- **WHEN** the user tabs to the group, navigates to March 2026, activates it, then clicks another month button and a covered bar
- **THEN** each activation opens the corresponding detail, marks selection and preserves month-button focus during keyboard use.

#### Scenario: An uncovered month cannot be activated

- **WHEN** the user focuses `sem dados` and tries to select it
- **THEN** no detail request is sent and the selection remains as it was.

### Requirement: The detail shows the source totals and breakdowns for the selected month

The detail SHALL announce the selected month's returned total and partial state. It SHALL show the prior-year amount only when the series supplies one. The seller and product category lists SHALL preserve the returned order, name and formatted amount, with decorative bars scaled to the greatest positive amount in each list and zero width for negative values. An empty list SHALL read `Sem faturamento neste mês.` A null category list SHALL read `Categoria disponível só até set/2026: os itens dos pedidos do ERP ainda não são copiados`. The screen SHALL NOT derive any total from the lists. The loaded detail SHALL be announced politely without moving focus. The selection SHALL survive changes elsewhere on the page, such as selecting another week, and a slow response for a previous selection SHALL NOT replace the current detail.

#### Scenario: Source figures are authoritative

- **WHEN** March 2026 returns a total of 39815000 cents and a prior-year comparison while the returned breakdowns do not sum to that total
- **THEN** the detail reads `mar/2026: R$ 398.150,00`, shows the comparison below it and shows both lists in returned order, including any negative value as text with a zero-width bar.

#### Scenario: Categories are unavailable or a list is empty

- **WHEN** a selected month has a null category list, an empty breakdown list, or no earlier comparison figure
- **THEN** it shows the applicable category or no-revenue message and omits the absent comparison amount.

#### Scenario: The user's current selection owns the detail

- **WHEN** the user selects A and quickly selects B, receives A late, selects another week on the weekly chart, or selects a cached month again
- **THEN** only the active month's detail appears, the selection survives the week change, and there is only one rendered detail.

### Requirement: Pending history is disclosed before the monthly chart

A positive pending count SHALL show above the chart with Portuguese singular or plural wording. A count of zero or null SHALL show no pending notice.

#### Scenario: The history load reports pending titles

- **WHEN** the count is 12, 1, 0 or null
- **THEN** 12 displays `12 títulos da planilha ficaram pendentes; meses antigos podem estar abaixo do real`, 1 displays `1 título da planilha ficou pendente; meses antigos podem estar abaixo do real`, and 0 and null show no notice.

### Requirement: The weekly change uses one decimal and a sign

The change of a week, a seller or a state SHALL be computed from its two totals in cents as `(week − previous) ÷ previous × 100`, rounded to one decimal with halves away from zero, and SHALL be shown as a signed percentage: `+14,5%` for a rise, `−3,2%` for a fall (with the minus sign U+2212), and `0,0%` when the difference is zero cents. The sign SHALL follow the sign of the difference in cents even when the rounded percentage is `0,0`. When the previous total is zero, no percentage SHALL be shown. A rise and a fall SHALL be told apart by the sign, never by color alone.

#### Scenario: Revenue rose

- **WHEN** the week totals 18450000 cents and the previous week 16120000 cents
- **THEN** the change reads `+14,5%`.

#### Scenario: Revenue fell

- **WHEN** the week totals 2903250 cents and the previous week 3000000 cents
- **THEN** the change reads `−3,2%`.

#### Scenario: Half-way percentages round away from zero

- **WHEN** the week totals 10025 cents against 10000 cents (exactly +0,25%), and in another week 9975 cents against 10000 cents (exactly −0,25%)
- **THEN** the changes read `+0,3%` and `−0,3%` respectively.

#### Scenario: Revenue did not change

- **WHEN** both totals are 500000 cents
- **THEN** the change reads `0,0%`.

#### Scenario: A tiny rise rounds to zero percent

- **WHEN** the week totals 10000100 cents and the previous week 10000000 cents
- **THEN** the change reads `+0,0%`.

#### Scenario: A very large rise groups thousands

- **WHEN** the week totals 1235500 cents and the previous week 1000 cents
- **THEN** the change reads `+123.450,0%`, with the percentage's thousands grouped.

#### Scenario: The previous week had no revenue

- **WHEN** the previous week's total is `0`
- **THEN** no percentage is shown, and no `Infinity` or `NaN` appears.

### Requirement: The overdue details list every portfolio with a seller filter

Under `Detalhes da semana`, the `Clientes em atraso` card SHALL show `<n> clientes · <total> · do maior atraso para o menor` (`1 cliente · …` for one), where the total is the sum of the customers' overdue amounts, and the start of the list in the order the API returns it (longest delay first), each with the company name, the overdue amount, the longest delay as `1 dia` or `<n> dias`, and a bar proportional to the longest delay of the list. `Ver tudo` SHALL open the window `Clientes em atraso` with the same line and a table with the columns Cliente, Vendedor, Vencido and Maior atraso, one row per customer in the returned order, showing the first eight rows and a `Ver todos os <n>` button that shows the rest when there are more. A seller filter `Vendedor` SHALL default to `Todas as carteiras` and SHALL list each seller present in the list once, in alphabetical order; choosing a seller SHALL show only that seller's customers in the same relative order. Each row SHALL have a `Ver títulos` button that expands and collapses, by pointer and keyboard, the customer's overdue receivables with number, amount, due date as `dd/mm/aaaa`, and days overdue, and SHALL expose whether it is expanded. An empty list SHALL show `Nenhum cliente em atraso.` and no `Ver tudo`. When a refreshed list no longer contains the chosen seller, the filter SHALL return to `Todas as carteiras` and show every customer, never an empty table.

#### Scenario: A manager opens the overdue window

- **WHEN** a manager selects `Ver tudo` on `Clientes em atraso` and the API returns three customers from two sellers
- **THEN** a window named `Clientes em atraso` shows three rows in the returned order with the four columns, and the filter shows `Todas as carteiras` followed by the two sellers alphabetically.

#### Scenario: The card shows the start of the list

- **WHEN** the overdue list has customers
- **THEN** the card shows how many customers and the total overdue, and the first customers with name, amount and longest delay in days.

#### Scenario: Filtering by seller

- **WHEN** the manager chooses one of the sellers in the filter
- **THEN** only that seller's customers remain, in the returned relative order, and choosing `Todas as carteiras` shows all three again.

#### Scenario: The chosen seller leaves the list on refresh

- **WHEN** the manager has chosen a seller and the list is fetched again without any customer of that seller
- **THEN** the filter shows `Todas as carteiras` and every customer of the refreshed list appears, and a later refresh that includes that seller again does not reselect them.

#### Scenario: Expanding a customer's receivables

- **WHEN** the manager activates a customer's `Ver títulos` with the keyboard
- **THEN** the button reports itself as expanded and the window lists each overdue receivable with number, amount in reais, due date such as `24/10/2026`, and days overdue; activating it again collapses it.

#### Scenario: A long list starts with eight customers

- **WHEN** the list has ten customers and the window opens
- **THEN** eight rows appear with `Ver todos os 10`, and activating it shows all ten.

#### Scenario: No customer is overdue

- **WHEN** the API returns an empty `customers` list
- **THEN** the card shows `Nenhum cliente em atraso.` without `Ver tudo`, and `Hoje · em atraso` shows `0 clientes` without `Ver lista`.

### Requirement: The monthly section compares revenue with the same month of the previous year

At the end of `/painel`, under the heading `Evolução mensal`, the dashboard SHALL display one entry for every calendar month from January 2025 to the current Recife month, in chronological order. Uncovered months SHALL keep their own entry. The section SHALL show the returned values side by side with a legend and an equivalent accessible table. All values SHALL share a scale that represents negative amounts below zero and remains valid when all amounts are zero. A missing total SHALL show the visible label `sem dados` and SHALL NOT draw a current value. An absent prior-year value SHALL NOT draw a comparison. When the current month is flagged partial it SHALL use a lighter fill and the visible label `parcial`. A coverage start after the first day of its month SHALL appear as `Dados a partir de dd/mm/aaaa`.

#### Scenario: The monthly section shows before any month is selected

- **WHEN** a manager opens `/painel` in December 2026
- **THEN** the monthly section shows 24 months, January year labels, both series in the legend, December 2026 marked `parcial`, and the hint `Escolha um mês para ver o detalhe.`

#### Scenario: Current and earlier values share the chart scale

- **WHEN** a month has values for both series
- **THEN** both values have proportional bars and appear in the table with month and situation.

#### Scenario: Missing values differ from covered zero and coverage can start mid-month

- **WHEN** the response includes missing current or prior-year values, a covered zero and a coverage start in the middle of a month
- **THEN** each missing current amount has a visible `sem dados` label and the month control announces it. Each missing value has no bar, covered zero reads `R$ 0,00`, and the coverage start note appears. Coverage beginning on day 01 has no note.

#### Scenario: The chart accepts negative and zero series

- **WHEN** the series includes a negative reversal or all amounts are zero
- **THEN** reversals extend below the zero baseline and both charts render with finite dimensions.

### Requirement: The dashboard opens on one page with a greeting

`/painel` SHALL show, in this order: above the level-1 heading, the current date in Recife as the weekday, day and month in Brazilian Portuguese (for example `Segunda, 7 de dezembro`, shown in capitals); the level-1 heading `Bom dia` from 05:00 to 11:59, `Boa tarde` from 12:00 to 17:59 and `Boa noite` from 18:00 to 04:59, by the time in Recife, without the user's name; the subtitle of the weekly matters when there is one; the `Resumo da semana` button once the selected week has loaded; the sample notice in `example` mode; the `Faturamento semana a semana` chart; the indicators; the heading `Detalhes da semana` with `Pautas da semana`, `Análise de vendas` and `Clientes em atraso`; and the `Evolução mensal` section. Managers and finance SHALL see the same chart, indicators, analysis, overdue list and monthly section; their weekly matters differ by the routes each role may read. Leaving aside the menu, which counts the finance queue for both roles (see `portal-navigation`), a manager's page SHALL request only `weekly-revenue`, `overdue-customers`, `monthly-revenue` and `contracts`; a finance user's page SHALL request only `weekly-revenue`, `overdue-customers`, `monthly-revenue` and `finance-queue`. Neither page SHALL send a request that the API would answer with `403` for that role.

#### Scenario: A manager opens the dashboard in the morning

- **WHEN** a manager opens `/painel` on 2026-12-07 at 09:30 in Recife
- **THEN** `Segunda, 7 de dezembro` appears above the level-1 heading `Bom dia`, followed by the chart, the indicators, `Detalhes da semana` with `Pautas da semana`, `Análise de vendas` and `Clientes em atraso`, and `Evolução mensal`.

#### Scenario: The greeting follows the hour in Recife

- **WHEN** the page is opened at 04:59, 05:00, 11:59, 12:00, 17:59 and 18:00 in Recife, whatever the browser's time zone
- **THEN** the heading reads `Boa noite`, `Bom dia`, `Bom dia`, `Boa tarde`, `Boa tarde` and `Boa noite` respectively.

#### Scenario: Each role requests only its routes

- **WHEN** a manager opens `/painel` in `api` mode
- **THEN** every request the page's blocks send is to `weekly-revenue`, `overdue-customers`, `monthly-revenue` or `contracts`, and none of them requests `finance-queue`.

#### Scenario: Finance sees the same page without forbidden requests

- **WHEN** a finance user opens `/painel` in `api` mode and every block loads
- **THEN** every request the page's blocks send is to `weekly-revenue`, `overdue-customers`, `monthly-revenue` or `finance-queue`, no request is sent to `contracts`, and no request is answered `403`.

### Requirement: The weekly chart shows thirteen closed weeks without inventing one

The `Faturamento semana a semana` chart SHALL show the thirteen consecutive closed weeks that end with its newest week, one bar per week, oldest on the left, each labelled with its Monday as `dd/mm`, with the hint `Toque numa semana para ver os detalhes dela`. On opening, the newest week SHALL be the last closed week as answered by the request without `weekStart`. The chart SHALL send seven weekly requests per window: its newest week and the weeks 2, 4, 6, 8, 10 and 12 weeks before it, reading each odd week from the previous total of the answer after it. A week answered `not_covered` SHALL have no bar, and neither SHALL the week before it nor the week after it that was read from a previous total, because that zero can be a missing week. A week whose request fails for another reason SHALL have no bar, and neither SHALL the week read from it nor the week after it that was read from a previous total; the chart SHALL then say `Algumas semanas não carregaram.` with `Tentar de novo`, which repeats only the failed requests. When the request for the newest week fails, the chart SHALL show `Não foi possível carregar o faturamento das semanas.` with `Tentar de novo` and no bar; when it is answered `not_covered`, the chart SHALL show `Sem dados para estas semanas`. A week without data SHALL never be drawn or announced as zero, while a covered week whose total is zero SHALL keep its bar label and read `R$ 0,00`. Until the window's requests have answered, the chart SHALL show `Carregando…`. Each bar SHALL be a button named with the week's dates and amount, and with its position against the normal band when the band is shown, exposing whether it is the selected week. The bars SHALL form one keyboard stop on the selected week, where Left, Right, Home and End move between weeks and Enter, Space or a click selects one. The newest week SHALL be selected when the chart opens. The selected week SHALL show its amount above its bar.

#### Scenario: Thirteen weeks from seven requests

- **WHEN** a manager opens `/painel` in `api` mode and the API answers the last closed week 2026-11-30 and every earlier week requested
- **THEN** the portal sends one weekly request without `weekStart` and six with `weekStart` 2026-11-16, 2026-11-02, 2026-10-19, 2026-10-05, 2026-09-21 and 2026-09-07, and the chart shows thirteen bars from `07/09` to `30/11` with the week of 30/11 selected.

#### Scenario: A week without data never becomes a zero

- **WHEN** the requests for 2026-09-21 and 2026-09-07 answer `400` with `reason` `not_covered`
- **THEN** the weeks of 07/09, 14/09 and 21/09 have no bar, the week of 28/09 (read as the previous total of 05/10) has no bar either, the week of 05/10 keeps its bar, and no bar or name reads `R$ 0,00` for the missing weeks.

#### Scenario: A failed week is left out and can be retried

- **WHEN** the request for 2026-10-19 answers `500` and the others succeed
- **THEN** the weeks of 26/10, 19/10 and 12/10 have no bar, the normal band is hidden, the chart says `Algumas semanas não carregaram.` with `Tentar de novo`, and a successful retry adds the three bars and the band.

#### Scenario: The newest week cannot load

- **WHEN** the request without `weekStart` answers `500`
- **THEN** the chart shows `Não foi possível carregar o faturamento das semanas.` with `Tentar de novo`, no bar, and no other weekly request is sent.

#### Scenario: Selecting a week by keyboard and pointer

- **WHEN** the user tabs to the chart, presses Left twice and Enter, and later clicks another bar
- **THEN** each activation selects that week, the bar exposes itself as pressed, its amount appears above it, and the indicators and the sales analysis follow the selected week.

#### Scenario: An odd week asks for its own breakdowns

- **WHEN** the user selects the week of 2026-11-23, which was read from the previous total of the newest week
- **THEN** the portal sends one request with `weekStart=2026-11-23` for its breakdowns, and selecting an even week sends no new request.

### Requirement: The normal band is the middle half of the twelve weeks before the newest

When all twelve weeks before the chart's newest week have a bar, the chart SHALL draw the normal band from the first to the third quartile of their twelve totals, computed by linear interpolation between ordered values (the inclusive method) and rounded to whole cents, and SHALL write `Faixa normal: metade central das 12 semanas anteriores, de R$ <Q1> a R$ <Q3>`. Each bar SHALL be shown as below the band (total under Q1), in the band (from Q1 to Q3) or above it (over Q3), with a legend `Abaixo da faixa`, `Na faixa normal`, `Acima da faixa` and `Semana escolhida`, and the revenue indicator SHALL label the selected week `Abaixo do normal`, `Dentro do normal` or `Acima do normal` with an icon and text. The band SHALL NOT change when another week is selected. The chart's baseline is zero: a band whose first quartile is negative SHALL be drawn from the baseline up to its third quartile, and a band entirely below zero SHALL not be drawn, while its sentence keeps the real limits. With fewer than twelve such weeks, the band, its sentence, the three band entries of the legend and the indicator's label SHALL be hidden.

#### Scenario: The band and the labels

- **WHEN** the twelve weeks before the newest total, in cents, 100, 200, …, 1200 times 1000
- **THEN** the sentence reads `Faixa normal: metade central das 12 semanas anteriores, de R$ 3.750,00 a R$ 9.250,00`, a newest week of R$ 10.000,00 is named above the band and labelled `Acima do normal`, and selecting the week of R$ 5.000,00 labels it `Dentro do normal` without moving the band.

#### Scenario: Too few weeks for a band

- **WHEN** only nine weeks before the newest have bars
- **THEN** no band, band sentence, band legend entries or `normal` label appear.

#### Scenario: A negative first quartile

- **WHEN** the band runs from −R$ 4,00 to R$ 6,00 on a chart whose scale is R$ 10,00
- **THEN** the band starts at the baseline and ends at 60% of the plot height, instead of covering R$ 10,00 from the baseline.

### Requirement: Arrows move the chart to older weeks and back

The chart SHALL offer the buttons `Semanas anteriores` and `Semanas seguintes`. `Semanas anteriores` SHALL move the window thirteen weeks back and SHALL be enabled only when every request of the current window answered with figures. `Semanas seguintes` SHALL move it thirteen weeks forward and SHALL be disabled on the window that ends at the last closed week. Moving the window SHALL select its newest week. The band of an older window SHALL be computed from that window's own weeks. The portal SHALL NOT hold a fixed earliest week: the API's `not_covered` answers decide where the history stops. The newest window SHALL follow the latest answer to the request without `weekStart`, and a selected week that leaves the window SHALL give way to the window's newest week.

#### Scenario: Going back thirteen weeks

- **WHEN** the newest week is 2026-11-30 and the user selects `Semanas anteriores`
- **THEN** the chart requests the weeks starting 2026-08-31, 2026-08-17, …, 2026-06-08, shows the window that ends on 31/08 with that week selected, and `Semanas seguintes` returns to the window that ends on 30/11.

#### Scenario: The history stops where the API says

- **WHEN** a request of the window answers `not_covered`
- **THEN** `Semanas anteriores` is disabled.

#### Scenario: Sample mode stops at its first week

- **WHEN** the portal runs in `example` mode and the user selects `Semanas anteriores` once
- **THEN** the chart shows only the earliest sample week, without a band, and `Semanas anteriores` is disabled.

### Requirement: Two indicators summarize the selected week and today's overdue position

Below the chart, `Faturamento · semana de dd/mm a dd/mm` SHALL show the selected week's dates (with both years when they fall in different years), its total, `<change> sobre a semana anterior (<previous total>)` when the previous total is not zero, and the band label when the band is shown. `Hoje · em atraso` SHALL show the number of customers in today's overdue list as `1 cliente` or `<n> clientes`, `<total> vencidos` when there are any, and a `Ver lista` button that opens the `Clientes em atraso` window. Selecting another week SHALL NOT change or re-request `Hoje · em atraso`. The risk indicator of the prototype SHALL NOT appear.

#### Scenario: The indicators of the newest week

- **WHEN** the newest week 30/11 to 06/12 totals 1000000 cents against 1200000 cents and four customers owe 250000 cents today
- **THEN** the indicators read `Faturamento · semana de 30/11 a 06/12`, `R$ 10.000,00`, `−16,7% sobre a semana anterior (R$ 12.000,00)`, `4 clientes`, `R$ 2.500,00 vencidos` and `Ver lista`.

#### Scenario: The overdue position does not follow the week

- **WHEN** the user selects another week
- **THEN** the revenue indicator shows that week and `Hoje · em atraso` keeps its figures without a new overdue request.

#### Scenario: The previous week had no revenue

- **WHEN** the selected week's previous total is zero
- **THEN** the revenue indicator shows the week's total without a comparison line.

### Requirement: The sales analysis compares sellers and states with the previous week

The `Análise de vendas` card SHALL show the selected week's total with its change, `Todos os vendedores · todos os estados`, `Semana de dd/mm a dd/mm · contorno = semana anterior`, and the start of `Por vendedor`, each seller in the returned order with name, total, change and a bar whose fill is the week's total and whose dashed outline is the previous week's, both on the scale of the largest amount of the list. `Ver tudo` SHALL open the window `Análise de vendas` with the same header and the whole lists `Por vendedor` and `Por estado`, and the filters `Vendedor` (`Todos os vendedores` and each seller) and `Estado` (`Todos os estados` and each state). Because the API returns sellers and states as separate cuts, choosing a seller or a state SHALL highlight and mark its row without changing any total or list, and the window SHALL say `Vendedor e estado são cortes separados: escolher um destaca a linha dele, sem cruzar os dois.` A list without rows SHALL read `Sem faturamento nesta semana.`

#### Scenario: The card and the window follow the selected week

- **WHEN** the selected week has two sellers and two states
- **THEN** the card shows the week's total, its change and both sellers with their totals and changes, and the window shows both sellers and both states in the returned order.

#### Scenario: A filter highlights without crossing

- **WHEN** the user chooses a seller and then a state in the window
- **THEN** each chosen row is marked as highlighted, the header total and every row's figures stay as returned, and no request is sent.

#### Scenario: A week without revenue

- **WHEN** the selected week's total is `0` and `bySeller` and `byState` are empty
- **THEN** the card shows `R$ 0,00` and its list and both lists of the window show `Sem faturamento nesta semana.`

### Requirement: Week details open in a window that returns to its card

`Ver tudo`, `Ver lista` and the windows they open SHALL use a modal window named by its title, with a round `Fechar` button. Escape and `Fechar` SHALL close it and return the focus to the control that opened it. With no preference for reduced motion, the window SHALL grow from its card when it opens and shrink back into it when it closes; with reduced motion it SHALL appear and disappear without movement. Content behind the window SHALL be unreachable while it is open.

#### Scenario: Opening and closing by keyboard

- **WHEN** the user activates `Ver tudo` on `Análise de vendas` with the keyboard and then presses Escape
- **THEN** a modal window named `Análise de vendas` opens with the focus inside it, and after Escape it is closed and the focus is back on `Ver tudo`.

#### Scenario: Closing with the button

- **WHEN** the user selects `Fechar` in the `Clientes em atraso` window opened from `Ver lista`
- **THEN** the window closes and the focus is back on `Ver lista`.

#### Scenario: Reduced motion

- **WHEN** the browser prefers reduced motion and a window opens and closes
- **THEN** no movement is played and the window is immediately in its final state.

### Requirement: Weekly matters gather what needs the reader this week

`Pautas da semana` SHALL be the first card of `Detalhes da semana`. It SHALL count every matter and list the five most urgent, each about one customer, built only from what the reader's role may read: for a manager, contracts whose situation is `notice_overdue` or `notify_by` and today's overdue customers; for finance, today's overdue customers and the orders waiting in the finance queue. Finance SHALL NOT request contracts. Signals about the same customer code SHALL form one matter: at most one contract signal (a passed notice deadline before a near one, then the earlier deadline), the overdue signal, and one queue signal for all of the customer's waiting orders. A matter with two or more signals SHALL say `<n> sinais ligados`. Matters SHALL be ordered: a passed notice deadline first; then two or more signals; then a near notice deadline; then waiting orders; then overdue receivables. Only finance has waiting orders and only the manager has contracts, so a manager reads passed deadline, two signals, near deadline, overdue, and finance reads two signals, waiting orders, overdue: a long overdue list never hides the queue. Within a group, the longer delay comes first, then the earlier notice deadline, then the older waiting order, then the company name. Each matter SHALL show its signals as status chips with icon and text (the contract situation label, `Em atraso`, `Na fila do financeiro`), the company name, `· <seller>` when the seller is known, and one sentence per signal from the data:

- passed deadline: `O prazo para avisar sobre a renovação venceu em <dd/mm/aaaa>. O contrato <number> termina em <dd/mm/aaaa>.`
- near deadline: `O prazo para avisar sobre a renovação vence em <dd/mm/aaaa>. O contrato <number> termina em <dd/mm/aaaa>.`
- overdue: `Tem <total> vencidos; o título mais antigo venceu há <n> dias.` and `<n> títulos vencidos`
- waiting orders: `Um pedido de <total> espera a decisão do financeiro desde <dd/mm>.` or `<n> pedidos esperam a decisão do financeiro; o mais antigo desde <dd/mm>.`

A contract carries no seller: the seller SHALL be taken from the same customer code in the overdue list or the finance queue, and when none is found the matter SHALL show no seller and no `Falar com`. The card and the window SHALL show `<n> de <N> tratados` for the matters listed, with a decorative progress bar, and, when more matters exist than are listed, `Os <N> mais urgentes de <total> assuntos.`; the card SHALL show the first two matters without controls, their last one faded when more follow, and `Ver tudo`, which opens the window `Pautas da semana` with every listed matter and, for each, `Falar com <seller>` (when the seller is known), `Já tratei` and `Ver ficha` (a link to the customer's record). While any of the role's sources loads, the card SHALL say it is loading; when any of them fails, it SHALL show `Não foi possível montar as pautas.` with `Tentar de novo`, which repeats only the failed requests, and no partial list; without matters it SHALL say `Nenhum assunto pede a sua atenção agora.` A failure here SHALL NOT hide the other blocks of the page. Each source SHALL join the matters only when it uses the same kind of data (`example` or `api`) as the dashboard, so sample and real records are never mixed; a source of the other kind is left out.

#### Scenario: The manager's matters are grouped and ordered

- **WHEN** a manager's contracts include `EX-C44` with `notice_overdue` and the overdue list includes `C-1` (20 days) and `C-3` (44 days), and a contract of `C-1` has `notify_by`
- **THEN** the matters read, in order, the passed deadline of `EX-C44` without seller or `Falar com`, `C-1` with `2 sinais ligados`, its seller, both sentences and `Falar com <seller>`, and then `C-3` with `Em atraso`.

#### Scenario: Finance sees overdue customers and waiting orders

- **WHEN** a finance user opens the dashboard and the finance queue holds two orders of `C-2`
- **THEN** no contracts request is sent, `C-2` shows `Em atraso`, `Na fila do financeiro`, `2 sinais ligados` and `2 pedidos esperam a decisão do financeiro; o mais antigo desde <dd/mm>.`

#### Scenario: Five matters listed, every matter counted

- **WHEN** eight customers are overdue
- **THEN** the window lists the five with the longest delays, the card and the window read `Os 5 mais urgentes de 8 assuntos.` and `0 de 5 tratados`, and the subtitle reads `8 assuntos pedem a sua atenção.`

#### Scenario: The finance queue is not hidden by overdue customers

- **WHEN** a finance user has seven overdue customers and one order of another customer waits in the queue
- **THEN** the order's customer is the first matter listed, with `Na fila do financeiro`, followed by the four overdue customers with the longest delays, and the subtitle reads `8 assuntos pedem a sua atenção.`

#### Scenario: A source fails

- **WHEN** the contracts request fails for a manager
- **THEN** the card shows `Não foi possível montar as pautas.` and `Tentar de novo`, no matter and no subtitle appear, the rest of the page keeps its figures, and `Tentar de novo` sends only the contracts request again.

### Requirement: Já tratei is kept only in the open page

`Já tratei` SHALL be a toggle button that marks its matter as handled, shows the matter with `Tratado`, and updates `<n> de <N> tratados`. The mark SHALL live only in the page: it is not sent to the API, not written to browser storage, and it is gone after leaving the page, reloading or signing out.

#### Scenario: Marking and unmarking a matter

- **WHEN** the user activates `Já tratei` on the first matter and then activates it again
- **THEN** the button is pressed and the card reads `1 de 5 tratados`, then it is not pressed and the card reads `0 de 5 tratados`, and no request is sent.

#### Scenario: The mark does not survive the page

- **WHEN** the user marks a matter and opens `/painel` again
- **THEN** every matter is unmarked and browser storage holds no mark.

### Requirement: The subtitle counts the open matters

Under the greeting, the dashboard SHALL read `<n> assuntos pedem a sua atenção.` or `1 assunto pede a sua atenção.`, where `<n>` is the number of every matter, listed or not, minus the listed matters marked as handled, only after every source of the matters has loaded and while that number is above zero. It SHALL show no count while loading, after a failure, or without matters.

#### Scenario: Subtitle with matters

- **WHEN** the manager's sources load with three matters and the user marks one as handled
- **THEN** the subtitle reads `3 assuntos pedem a sua atenção.` and then `2 assuntos pedem a sua atenção.`

#### Scenario: Matters beyond the list keep the subtitle

- **WHEN** there are eight matters and the user marks the five listed ones as handled
- **THEN** the window reads `5 de 5 tratados` and the subtitle reads `3 assuntos pedem a sua atenção.`

#### Scenario: No subtitle without a count

- **WHEN** a source of the matters is loading or failed, or there are no matters
- **THEN** no subtitle appears.

### Requirement: Falar com prepares a message without sending it

`Falar com <seller>` SHALL open the window `Mensagem para <seller>` with an editable text labelled `Revise o texto antes de enviar`, the note `O portal não envia nada sozinho. O WhatsApp abre numa nova aba com este texto, sem destinatário: escolha a conversa lá.`, `Cancelar` and the link `Abrir no WhatsApp`. The first text SHALL be `<seller>, sobre o cliente <company>: <subjects>. Consegue falar com eles esta semana e me contar como foi?`, with the subjects `o prazo para avisar sobre a renovação do contrato venceu`, `o prazo para avisar sobre a renovação do contrato está perto de vencer`, `há pagamentos em atraso` and `há um pedido esperando a decisão do financeiro` (or `há pedidos esperando a decisão do financeiro`). Because the text travels in the address of an external service, the first text MUST NOT contain a CNPJ, an amount, a contract number or a receivable number. The link SHALL point to `https://wa.me/?text=` followed by the encoded current text, with no phone number, and SHALL open in a new tab without giving that tab access to the portal (`noopener` and `noreferrer`). The portal SHALL send nothing by itself.

#### Scenario: The message names only the company and the subject

- **WHEN** the user activates `Falar com Lívia Prado` on an overdue matter of `Elétrica Exemplo Ltda`
- **THEN** the text reads `Lívia Prado, sobre o cliente Elétrica Exemplo Ltda: há pagamentos em atraso. Consegue falar com eles esta semana e me contar como foi?`, with no `R$`, digit group of a CNPJ, contract or receivable number.

#### Scenario: The link carries the edited text and no number

- **WHEN** the user adds ` Obrigado.` to the text
- **THEN** `Abrir no WhatsApp` points to `https://wa.me/?text=` with the encoded edited text, has no phone number, opens in a new tab and has `rel` `noopener noreferrer`, and no request is sent.

### Requirement: Resumo da semana copies a text built from the figures on screen

Once the selected week has loaded, the dashboard heading SHALL offer `Resumo da semana`, which opens the window `Resumo da semana` with an editable text labelled `Revise antes de copiar`, the note `O texto usa a semana escolhida no gráfico. Cole no WhatsApp ou no e-mail da diretoria.`, `Cancelar` and `Copiar resumo`. The text SHALL be built only from figures already on the page, one line each, leaving out a line whose figures did not load:

- `Semana de <dd/mm a dd/mm>: faturamento de <total>` plus ` (<change> sobre a semana anterior)` when the previous total is not zero, plus `, <abaixo do|dentro do|acima do> normal` when the band is shown, then `.`, plus ` <seller> liderou com <total>.` for the seller with the highest total when there is one;
- `Hoje: <n> clientes com títulos vencidos (<total>).`, `Hoje: 1 cliente com títulos vencidos (<total>).` or `Hoje: nenhum cliente com títulos vencidos.`;
- `<n> assuntos na pauta desta semana.`, counting every matter, listed or not,, `1 assunto na pauta desta semana.` or `Nenhum assunto na pauta desta semana.`

`Copiar resumo` SHALL copy the current text and announce `Resumo copiado.` as a status, or, when the browser refuses, announce `Não foi possível copiar. Selecione o texto e copie manualmente.` as an alert. Closing the window SHALL discard edits; opening it again SHALL rebuild the text.

#### Scenario: The summary of the selected week

- **WHEN** the selected week 30/11 to 06/12 totals R$ 10.000,00 against R$ 12.000,00 above the band, Seller B leads with R$ 6.000,00, three customers owe R$ 4.700,00 and there are three matters
- **THEN** the text is `Semana de 30/11 a 06/12: faturamento de R$ 10.000,00 (−16,7% sobre a semana anterior), acima do normal. Seller B liderou com R$ 6.000,00.`, `Hoje: 3 clientes com títulos vencidos (R$ 4.700,00).` and `3 assuntos na pauta desta semana.`, one per line.

#### Scenario: Copying

- **WHEN** the user edits the text and selects `Copiar resumo`
- **THEN** the clipboard receives the edited text and `Resumo copiado.` is announced.

#### Scenario: Copying is refused

- **WHEN** the browser refuses to write to the clipboard
- **THEN** `Não foi possível copiar. Selecione o texto e copie manualmente.` is announced as an alert and the text stays in the window.

### Requirement: A cut card list fades into its window

When a card of `Detalhes da semana` shows only the start of a list that continues in its window, the last row shown SHALL fade out towards the bottom of the card. A card that shows every row SHALL NOT fade. The fade SHALL be static, so it needs no reduced-motion alternative.

#### Scenario: A long overdue list

- **WHEN** six customers are overdue
- **THEN** the card shows five and its list fades at the bottom.

#### Scenario: A short list

- **WHEN** three customers are overdue and two sellers sold in the week
- **THEN** neither list fades.
