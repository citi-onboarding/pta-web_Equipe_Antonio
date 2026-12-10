## MODIFIED Requirements

### Requirement: The manager sees every contract ordered by notice deadline

On `/contratos`, the portal SHALL show one row per contract returned by the contracts source, with the customer's company name, the contract number, the end of validity and the notice deadline, both as `dd/mm/aaaa`, and the situation. Rows SHALL keep the order the source returns, which is by ascending notice deadline (nearest first, past deadlines before future ones), then by number. Dates SHALL be shown as the same calendar day the source sends, whatever the browser's time zone. The page SHALL show, above its title, `Contratos · situação em dd/mm/aaaa` with the reference date `asOf`, or with the current day in Recife while the list is loading or has failed, and below the title `Contratos de fornecimento ordenados pela data limite de aviso, para decidir cada renovação a tempo.`. Rows whose notice deadline is past or near (`notice_overdue` and `notify_by`) SHALL be marked as needing attention.

#### Scenario: The list shows each contract's fields in the source's order

- **WHEN** the source returns contracts `CT-2` (notice deadline 2026-12-02) and `CT-1` (notice deadline 2027-03-01), in that order, with `asOf` 2026-12-04
- **THEN** the page shows `CT-2` before `CT-1`, each with its company name, end of validity and notice deadline as `dd/mm/aaaa`, and `Contratos · situação em 04/12/2026` above the title.

#### Scenario: A date keeps its calendar day in any time zone

- **WHEN** a contract ends on 2027-01-01, `asOf` is 2026-12-31 and the browser runs in a time zone west of UTC
- **THEN** the end of validity is shown as `01/01/2027` and the reference date as `31/12/2026`.

#### Scenario: The reference date before the list arrives

- **WHEN** the request fails on 2026-12-07 in Recife
- **THEN** `Contratos · situação em 07/12/2026` appears above the title.

#### Scenario: Contracts that need attention

- **WHEN** the list has one contract in each situation
- **THEN** only the `notice_overdue` and the `notify_by` rows are marked.

## ADDED Requirements

### Requirement: The contracts page counts the contracts per situation

Above the table, the page SHALL show four cards counted from the returned list, in this order: `Prazo de aviso vencido`, `Avisar em breve`, `Em dia` and `Vencido`, each with the icon and colors of its situation and the number of contracts in it, zero included. The count SHALL use the situation as sent, and the cards SHALL NOT appear for an empty list, a failure or while loading. The period behind `Avisar em breve` is set on the server, so the card does not name it.

#### Scenario: Counts of a list

- **WHEN** the source returns one `notice_overdue` and one `on_track` contract
- **THEN** the cards read `Prazo de aviso vencido` 1, `Avisar em breve` 0, `Em dia` 1 and `Vencido` 0, in that order

#### Scenario: No cards without contracts

- **WHEN** the source returns an empty list
- **THEN** no count card appears.
