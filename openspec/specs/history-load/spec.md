# history-load Specification

## Purpose

Show the administrator, on screen only, what the latest completed legacy history load read, corrected, discarded and left pending per source file and per problem type, and let them browse the affected lines by file and type (RN-16).

## Requirements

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

### Requirement: Filterable list of affected lines

The page SHALL list the corrected, discarded and pending lines of the latest load with file, line number, action and problem type, in the order the API returns them. It SHALL offer a file filter and a problem-type filter built from the report, each with an "all" option, and pagination with previous and next controls and the page position. Changing a filter SHALL return to the first page. When the filters match no line, the page SHALL say so with its own message. The list SHALL be read for the summary's load; when both reads have settled and the list reports a different load (a newer one, or none while the summary has one), the page SHALL show `Uma carga nova terminou. Atualizando…` as a status and read the summary again at most once for that pair of loads.

#### Scenario: Summary and list from different loads

- **WHEN** a load finishes between the summary and the list reads, so the list's run differs from the summary's
- **THEN** the page shows `Uma carga nova terminou. Atualizando…` and reads the summary once more, and a summary for the newer load reads that load's list
- **WHEN** the server keeps answering with different loads
- **THEN** the page reads the summary again only once for that pair
- **WHEN** both reads name the same load
- **THEN** no extra read happens

#### Scenario: Filter by problem type

- **WHEN** the administrator chooses the type "Cliente sem correspondência"
- **THEN** the page requests the list with that type and the first page, and shows line 8.231 of the orders file with the action "Pendente" and the type "Cliente sem correspondência"

#### Scenario: Filter by file

- **WHEN** the administrator chooses the file "titulos.csv"
- **THEN** the page requests the list with that file and the first page and shows only its lines

#### Scenario: Next page

- **WHEN** the total exceeds one page and the administrator chooses the next page
- **THEN** the page requests page 2 with the same filters, shows its lines, and disables "next" on the last page and "previous" on the first

#### Scenario: Filters match nothing

- **WHEN** the list for the chosen filters is empty
- **THEN** the page shows "Nenhuma linha com esses filtros" instead of an empty table

#### Scenario: Focus after changing page

- **WHEN** the administrator activates the next or previous page control with the keyboard
- **THEN** focus moves to the heading of the lines section and stays there when the new page arrives

#### Scenario: Page beyond the end

- **WHEN** a page after the first one comes back without lines
- **THEN** the page shows "Esta página não tem mais linhas" with a "Voltar à primeira página" control, which requests the first page with the same filters

#### Scenario: Repeated entries

- **WHEN** the list holds two entries with the same file, line, action and problem type
- **THEN** the page shows both

### Requirement: Loading, failure and sample data

The page SHALL show a loading state while the report or list loads, and an error state with "Tentar novamente" when a request fails or a response does not match the expected format, without showing figures from a previous successful response for another filter, zeros or sample data. With `VITE_HISTORY_LOAD_SOURCE=example` (the default) the page SHALL show fictitious figures for files named as examples (`exemplo-clientes.xlsx`, `exemplo-pedidos.xlsx`, `exemplo-titulos.csv`) with the notice `Números inventados · o relatório real ainda não está ligado.` and SHALL send no history load request; with `api` it SHALL read the portal API with the session token. Both reads SHALL accept the query's cancellation signal, in API and example mode, so a read the page no longer needs can be cancelled.

#### Scenario: Read no longer needed

- **WHEN** the report or the list is read
- **THEN** the query's cancellation signal reaches the request, and an aborted signal stops the read in API and example mode

#### Scenario: Failed request

- **WHEN** the report request answers 500 or an invalid body
- **THEN** the page shows the error state with "Tentar novamente", and retrying after the API recovers shows the report

#### Scenario: Filter change while the new list loads

- **WHEN** the administrator changes a filter and the new list has not arrived yet
- **THEN** the page shows the loading state and none of the previous filter's lines

#### Scenario: Failed list request

- **WHEN** the report loads but the list request answers 500 or an invalid body
- **THEN** the list area shows the error state with "Tentar novamente" and no line, and retrying after the API recovers shows the list

#### Scenario: Sample data

- **WHEN** the source is `example`
- **THEN** the page shows `Números inventados · o relatório real ainda não está ligado.` with the sample report and list, whose files are named `exemplo-…`, and no request reaches the API

### Requirement: Administrator-only page

Only the ADMIN role SHALL reach the page from the menu or by address. Any other role typing `/carga-do-historico` SHALL see the access-denied page, and the API SHALL refuse them independently.

#### Scenario: Seller types the address

- **WHEN** a signed-in SELLER opens `/carga-do-historico`
- **THEN** the portal shows "Você não tem acesso a esta página" and sends no history load request

### Requirement: The affected lines follow the approved board

The list of affected lines SHALL sit under the level-2 heading `Linhas afetadas`, with the file and problem-type filters in one filter card, and SHALL show the lines in the shared table with the columns `Arquivo`, `Linha`, `Ação` and `Tipo de problema`. The heading SHALL keep receiving the focus after a page change.

#### Scenario: Columns of the list

- **WHEN** the administrator opens the page with a corrected and a pending line
- **THEN** the table headed `Arquivo`, `Linha`, `Ação` and `Tipo de problema` shows both lines under `Linhas afetadas`
