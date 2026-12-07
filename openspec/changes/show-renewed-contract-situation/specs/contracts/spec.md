## MODIFIED Requirements

### Requirement: Each situation has its own label, icon and color, and an amendment is marked

The portal SHALL show the situation the source sends, without deriving it from the dates: `on_track` as `Em dia`, `notify_by` as `Avisar até <notice deadline as dd/mm/aaaa>`, `notice_overdue` as `Prazo de aviso vencido`, `expired` as `Vencido`, and `renewed_automatically` as `Renovado automaticamente`. Each of the original four situations SHALL have a distinct color and a distinct icon next to its label, so that no situation depends on color alone, and SHALL meet WCAG 2.1 AA contrast in light and dark color schemes. The new situation SHALL also have a visible text label and icon using an existing neutral token. A contract with `hasAmendment` true SHALL show the text mark `Aditivo`; a contract without one SHALL show no mark.

#### Scenario: The four situations have their labels

- **WHEN** the source returns one contract in each original situation, the `notify_by` one with notice deadline 2026-12-15
- **THEN** the rows show `Em dia`, `Avisar até 15/12/2026`, `Prazo de aviso vencido` and `Vencido`, each with an icon, and no two original situations share the same icon or color.

#### Scenario: The renewed situation loads and is labelled

- **WHEN** the API returns a contract with `situation: renewed_automatically`
- **THEN** the portal accepts the response and shows `Renovado automaticamente` with an icon, instead of showing the load error.

#### Scenario: The page does not recompute the situation

- **WHEN** the source returns a contract whose notice deadline is far in the future but whose situation is `notice_overdue`
- **THEN** the row shows `Prazo de aviso vencido`, as sent.

#### Scenario: An amended contract carries the mark

- **WHEN** the source returns one contract with `hasAmendment` true and another with `hasAmendment` false
- **THEN** only the first row shows `Aditivo`.

#### Scenario: The situations stay readable in both color schemes

- **WHEN** the list with the original four situations, the renewed situation and an amendment mark is checked with axe at 390 px and 1280 px, in light and dark color schemes
- **THEN** there is no WCAG 2.1 AA violation and the page has no horizontal scroll.

### Requirement: Sample contracts are fictitious and have the API's shape

Sample contracts SHALL pass the same validation as the real response, SHALL use only invented company names and contract numbers, with no customer name, code, CNPJ or contract number from the DistriLux material, and SHALL be consistent the way real responses are: one contract in each of the five situations, at least one with an amendment, each notice deadline before its recorded end of validity, `asOf` equal to today in Recife, and the list ordered by ascending notice deadline then by number. Each sample situation SHALL agree with the RN-11 rule applied to its own dates and renewal flag on `asOf`: more than 30 days to the notice deadline is `on_track`, 30 or fewer is `notify_by`, a past deadline within validity is `notice_overdue`, a past end of validity without auto-renewal is `expired`, and a past recorded end with auto-renewal is `renewed_automatically`.

#### Scenario: Sample contracts pass the response validation and are ordered

- **WHEN** the sample list for any day is checked against the response validation
- **THEN** it is accepted, has one contract in each of the five situations and at least one amendment, and is ordered by ascending notice deadline then by number.

#### Scenario: Sample situations agree with their dates

- **WHEN** the sample list is built for a given instant
- **THEN** `asOf` is that instant's calendar day in Recife and every situation matches RN-11 applied to that contract's dates and renewal flag on `asOf`.
