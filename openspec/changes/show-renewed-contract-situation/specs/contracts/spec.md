## MODIFIED Requirements

### Requirement: Each situation has its own label, icon and color, and an amendment is marked

The portal SHALL show the situation the source sends, without deriving it from the dates: `on_track` as `Em dia`, `notify_by` as `Avisar até <notice deadline as dd/mm/aaaa>`, `notice_overdue` as `Prazo de aviso vencido`, `expired` as `Vencido`, and `renewed_automatically` as `Renovado automaticamente`. Each of the five situations SHALL have a distinct icon next to its label so that no situation depends on color alone, and SHALL meet WCAG 2.1 AA contrast in light and dark color schemes. The original four situations SHALL each keep their distinct color tone, while `renewed_automatically` SHALL share only the neutral tone with `expired` while keeping its own label and distinct icon. Only `notice_overdue` and `notify_by` rows SHALL be marked as needing attention; `renewed_automatically` rows SHALL NOT be marked as needing attention. A contract with `hasAmendment` true SHALL show the text mark `Aditivo`; a contract without one SHALL show no mark.

#### Scenario: The four situations have their labels

- **WHEN** the source returns one contract in each original situation, the `notify_by` one with notice deadline 2026-12-15
- **THEN** the rows show `Em dia`, `Avisar até 15/12/2026`, `Prazo de aviso vencido` and `Vencido`, each with an icon, and no two original situations share the same icon or color.

#### Scenario: The renewed situation loads and is labelled without an attention mark

- **WHEN** the API returns a contract with `situation: renewed_automatically`
- **THEN** the portal accepts the response and shows `Renovado automaticamente` with its own distinct icon (different from the other four situations) and without an attention mark, instead of showing the load error.

#### Scenario: The page does not recompute the situation

- **WHEN** the source returns a contract whose notice deadline is far in the future but whose situation is `notice_overdue`
- **THEN** the row shows `Prazo de aviso vencido`, as sent.

#### Scenario: An amended contract carries the mark

- **WHEN** the source returns one contract with `hasAmendment` true and another with `hasAmendment` false
- **THEN** only the first row shows `Aditivo`.

#### Scenario: The situations stay readable in both color schemes

- **WHEN** the list with all five situations and an amendment mark is checked with axe at 390 px and 1280 px, in light and dark color schemes
- **THEN** there is no WCAG 2.1 AA violation and the page has no horizontal scroll.

### Requirement: Sample contracts are fictitious and have the API's shape

Sample contracts SHALL pass the same validation as the real response, SHALL use only invented company names and contract numbers, with no customer name, code, CNPJ or contract number from the DistriLux material, and SHALL be consistent the way real responses are: one contract in each of the five situations, at least one with an amendment, each notice deadline before its recorded end of validity, `asOf` equal to today in Recife, and the list ordered by ascending notice deadline then by number. Each sample situation SHALL agree with the RN-11 rule applied to its own dates and renewal flag on `asOf`: more than 30 days to the notice deadline is `on_track`, 30 or fewer is `notify_by`, a past deadline within validity is `notice_overdue`, a past end of validity without auto-renewal is `expired`, and a past recorded end with auto-renewal is `renewed_automatically`.

#### Scenario: Sample contracts pass the response validation and are ordered

- **WHEN** the sample list for any day is checked against the response validation
- **THEN** it is accepted, has one contract in each of the five situations and at least one amendment, and is ordered by ascending notice deadline then by number.

#### Scenario: Sample situations agree with their dates

- **WHEN** the sample list is built for a given instant
- **THEN** `asOf` is that instant's calendar day in Recife and every situation matches RN-11 applied to that contract's dates and renewal flag on `asOf`.

### Requirement: The contracts page counts the contracts per situation

Above the table, the page SHALL always show four cards counted from the returned list, in this order: `Prazo de aviso vencido`, `Avisar em breve`, `Em dia` and `Vencido`, each with the icon and colors of its situation and the number of contracts in it, zero included. When at least one returned contract has situation `renewed_automatically`, the page SHALL show a fifth card `Renovado automaticamente` immediately after `Vencido`, with its own icon, neutral tone and the count of renewed contracts; when no returned contract has `renewed_automatically`, that fifth card SHALL NOT appear. The count SHALL use the situation as sent, the sum of the shown cards SHALL equal the number of contracts returned, and the cards SHALL NOT appear for an empty list, a failure or while loading. The period behind `Avisar em breve` is set on the server, so the card does not name it.

#### Scenario: Counts of a list

- **WHEN** the source returns one `notice_overdue` and one `on_track` contract, and no `renewed_automatically` contract
- **THEN** only the four cards read `Prazo de aviso vencido` 1, `Avisar em breve` 0, `Em dia` 1 and `Vencido` 0, in that order, and `Renovado automaticamente` does not appear.

#### Scenario: Fifth conditional card when at least one contract is renewed automatically

- **WHEN** the source returns contracts that include at least one `renewed_automatically` contract
- **THEN** the fifth card `Renovado automaticamente` appears immediately after `Vencido` with its distinct icon and exact count, and the sum of all five cards equals the number of returned contracts.

#### Scenario: No cards without contracts

- **WHEN** the source returns an empty list
- **THEN** no count card appears.
