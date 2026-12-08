## MODIFIED Requirements

### Requirement: Only a PDF of up to 10 MB can be sent

`/triagem` SHALL offer a file field labelled `Documento em PDF`, a button `Enviar`, and the hint `PDF de até 10 MB`. The whole dashed area SHALL open the file chooser, SHALL say `Clique para escolher o arquivo` while no file is chosen and the name of the file afterwards, and SHALL show when its field has keyboard focus. A file SHALL be accepted when its type is PDF, or its type is empty and its name ends in `.pdf` in any case. Refusals SHALL appear on selection, be associated with the field, and block sending: `Escolha um arquivo PDF.` for another type or for sending with no file, `O arquivo passa de 10 MB.` above 10,000,000 bytes (the API limit), `O arquivo está vazio.` for an empty file.

#### Scenario: Refused files make no request

- **WHEN** the user chooses a `.jpg`, a 14 MB PDF, an empty file, or a file of 10,000,001 bytes, or presses `Enviar` with no file
- **THEN** the matching message appears and no request is made

#### Scenario: Limits are inclusive

- **WHEN** the user sends a PDF of exactly 10,000,000 bytes, or a file named `.PDF` with an empty type
- **THEN** the file is sent in exactly one upload request

#### Scenario: The chosen file is named

- **WHEN** the user opens `/triagem` and then chooses `pedido.pdf`
- **THEN** the area shows `Clique para escolher o arquivo` at first and `pedido.pdf` in its place afterwards

### Requirement: The result shows what the agent concluded and how

`/triagem/{id}` SHALL have the level-1 heading `Resultado da triagem` and a `Voltar para Triagem` link to `/triagem`. For a classified document the result heading SHALL be `<type> · <company> (<code>)`, or `<type> · Cliente não identificado`, with types `Pedido`, `Contrato`, `Outro`, and `Tipo não identificado`. It SHALL show `Motivo` when there is a reason, `Opções de cliente` (company, code, formatted CNPJ, not selectable) when no customer was found and options exist, `Observações` when any, and `Passos da análise` as an ordered list of step summaries in server order. An unreadable document SHALL be headed `Não foi possível ler este arquivo` and a failed analysis `A análise falhou. Envie o documento novamente.`; both still show reason, observations, steps, and download when present. The result heading, the file name and `Baixar PDF` SHALL share one card, followed by one card per section.

#### Scenario: Uncertain customer

- **WHEN** a contract has two customer options and no customer
- **THEN** the heading is `Contrato · Cliente não identificado` and both options appear with formatted CNPJ and nothing selectable

#### Scenario: Nothing to explain

- **WHEN** a document of type other has no reason and no observations
- **THEN** no empty section appears

#### Scenario: Unreadable and failed documents

- **WHEN** the status is `unreadable` or `failed`
- **THEN** the corresponding heading appears

### Requirement: Earlier triages are listed

`/triagem` SHALL show `Triagens anteriores` as returned by the API for the signed-in user, in a table with the columns `Arquivo`, `Data`, `Tipo`, `Cliente` and `Ações`. Each item SHALL show the file name, the date in Recife time, the type or the status label `Não lido` or `Falhou`, the customer or `Cliente não identificado`, a link `Ver resultado`, and a button `Baixar PDF`, the last two named with the file name. An empty list SHALL say `Nenhuma triagem ainda.` With more than one page the list SHALL offer `Anterior`, `Próxima`, and `Página X de Y`, and `Anterior` SHALL work when the current page is beyond the last one. While another page loads, the page controls SHALL stay in place, keeping keyboard focus, and SHALL NOT move again until it arrives.

#### Scenario: Empty list

- **WHEN** the list answers with no items and zero pages
- **THEN** `Nenhuma triagem ainda.` appears

#### Scenario: Pages, dates, and statuses

- **WHEN** there are two pages, an item created at `2026-12-02T01:30:00.000Z`, and unreadable and failed items
- **THEN** `Próxima` requests page 2 and `Anterior` returns, the date reads `01/12 às 22h30`, and the unreadable and failed items carry text labels

#### Scenario: Focus survives a page change

- **WHEN** the user activates `Próxima` and the next page has not arrived yet
- **THEN** the same button stays on screen with keyboard focus, `Carregando…` shows without the previous page's items, and activating it again requests nothing

#### Scenario: Open a result from the list

- **WHEN** the user activates `Ver resultado` of an item
- **THEN** `/triagem/{id}` of that item opens
