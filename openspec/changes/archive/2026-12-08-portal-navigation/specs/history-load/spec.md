## MODIFIED Requirements

### Requirement: Load summary per file

The history load page SHALL show, above its title, `Administração · última carga em dd/mm às HHhMM` with the date and time of the latest completed load in Recife time, or `Administração` while the report is loading, has failed or has no load, and below the title `O que a última carga leu, corrigiu, descartou e deixou pendente em cada arquivo.`. For each source file it SHALL show one card named after the file with the numbers of lines read, corrected, discarded and pending, formatted with Brazilian thousands separators. For each file it SHALL list the problem types with their action and number of lines, using Portuguese labels for known reason codes and the code itself for an unknown one.

#### Scenario: Completed load

- **WHEN** the administrator opens the page and the report has the orders file with 15359 read, 412 corrected, 30 discarded and 18 pending lines
- **THEN** the page shows "Pedidos 2025-2026 - Comercial.xlsx" with 15.359 lidas, 412 corrigidas, 30 descartadas and 18 pendentes, and `Administração · última carga em` with the load's date and time

#### Scenario: Load time with more than three fractional digits

- **WHEN** the report's run time is a valid offset instant with microseconds, such as `2026-12-03T13:02:30.123456Z`
- **THEN** the page shows the load's date and time at the minute, as for a time with milliseconds

#### Scenario: Problem types in Portuguese

- **WHEN** a file has the problem `pending` / `customer_unmatched` with 18 lines and an unknown problem `discarded` / `new_reason` with 2 lines
- **THEN** the page shows "Cliente sem correspondência" as pending with 18 and "new_reason" as discarded with 2, each action written as text

#### Scenario: No completed load

- **WHEN** the report has no run
- **THEN** the page shows "A carga ainda não rodou", `Administração` above the title and no summary, filter or list

## ADDED Requirements

### Requirement: The affected lines follow the approved board

The list of affected lines SHALL sit under the level-2 heading `Linhas afetadas`, with the file and problem-type filters in one filter card, and SHALL show the lines in the shared table with the columns `Arquivo`, `Linha`, `Ação` and `Tipo de problema`. The heading SHALL keep receiving the focus after a page change.

#### Scenario: Columns of the list

- **WHEN** the administrator opens the page with a corrected and a pending line
- **THEN** the table headed `Arquivo`, `Linha`, `Ação` and `Tipo de problema` shows both lines under `Linhas afetadas`
