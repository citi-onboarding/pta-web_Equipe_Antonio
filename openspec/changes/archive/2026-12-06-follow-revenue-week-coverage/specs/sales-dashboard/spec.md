## MODIFIED Requirements

### Requirement: Sample data is fictitious and has the API's shape

Sample data SHALL satisfy the same validation as the real responses of both routes, SHALL use only invented company and seller names, and SHALL contain no customer name or code taken from the DistriLux spreadsheets or ERP. Sample figures SHALL be internally consistent the way real responses are: each breakdown adds up to the week's total and is ordered from the largest total down, a week's previous total equals the earlier week's total, consecutive weeks differ, each customer's overdue amount is the sum of their receivables, the longest delay is the largest of their receivables' delays, each due date is the reference date minus the days overdue, and customers are ordered by longest delay first. Sample receivable numbers SHALL stay below 1000, far below the numbering of real DistriLux receivables. Sample weekly data SHALL cover the last closed week and the three weeks before it: an earlier week SHALL be refused the way the API refuses a week it does not cover, and the earliest covered sample week SHALL report a previous total of zero, with zero previous totals in its breakdowns.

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

### Requirement: A failed or invalid real response never becomes figures

In `api` mode, when a sales-dashboard request fails (network failure, HTTP error, or a body outside the documented response shape), the affected area SHALL show `Não foi possível carregar os dados.` with a `Tentar novamente` button and SHALL NOT show zeros, previously loaded figures, sample figures, or the sample-data notice in their place. `Tentar novamente` SHALL repeat the request and show the figures when it succeeds. A weekly-revenue answer `400` whose Problem Details body carries `reason` `not_covered` SHALL NOT count as a failure: it SHALL show the no-data state of the selected week, and the request SHALL NOT be repeated automatically. The portal SHALL decide from the `reason` member alone, never from the `detail` text. A `400` without `reason`, or with any other `reason` value, SHALL remain a failure.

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
