## ADDED Requirements

### Requirement: Menu entries count the work waiting behind them

In the menu, `Clientes em atraso` SHALL show, for a seller, how many customers of their own portfolio are overdue, and `Fila do financeiro` SHALL show, for finance and the manager, how many orders wait for a decision. Each count SHALL come from the same request and cached answer as its page: `GET /api/v1/sales-dashboard/overdue-customers` for the seller and `GET /api/v1/finance-queue` for finance and the manager. No other role SHALL request them for the menu, and no other entry SHALL show a count: risk and contracts counts are out of scope. The menu shows no sample-data notice, so a count SHALL come only from a source in `api` mode; with sample data the entry SHALL show no number. The menu MAY keep the queue's count for half a minute before asking again. A count SHALL appear only after its answer arrived and only when it is above zero; while loading, after a failure, or with zero, the entry SHALL show no number, never `0`. The entry's accessible name SHALL include the count in words, in parentheses after the label, as `Clientes em atraso (2 clientes)` or `Fila do financeiro (1 pedido aguardando)`, and the visible number SHALL not be read twice.

#### Scenario: A seller with overdue customers

- **WHEN** a seller signs in with the API and their portfolio has two overdue customers
- **THEN** the menu link is named `Clientes em atraso (2 clientes)` and shows `2`, and no finance queue request is sent.

#### Scenario: Finance with waiting orders

- **WHEN** a finance user signs in with the API and three orders wait
- **THEN** the menu link is named `Fila do financeiro (3 pedidos aguardando)` and shows `3`, and the menu sends no overdue request.

#### Scenario: Nothing to count yet

- **WHEN** the count request is still loading, fails, or answers an empty list, or the source uses sample data
- **THEN** the entry is named only `Clientes em atraso` or `Fila do financeiro` and shows no number.

#### Scenario: An admin has no counts

- **WHEN** an admin signs in
- **THEN** the menu sends neither request and shows no number.

### Requirement: Error reports carry no response content

When the portal reports an unexpected error to the browser console, the report SHALL contain only the error's name, a fixed message for every error but a plain `Error`, the kind the portal raises, whose message is kept, the HTTP status when there is one, a short problem code taken from the response when it is a plain identifier, and the context given by the portal. It MUST NOT contain the response body, a message provided by the API, the request address, headers, or the session token.

#### Scenario: A route fails with an API error

- **WHEN** a route fails with an API error whose response body carries a customer's name and a message
- **THEN** the console report has the name `ApiError`, a fixed message, the status and the problem code, and neither the name, the API's message, the address nor the body.

#### Scenario: A thrown value that is not an error

- **WHEN** a route fails with a value that is not an error object
- **THEN** the report says only that a non-error value was thrown, without the value.

#### Scenario: A validation error

- **WHEN** a value fails validation and the error's message quotes it
- **THEN** the report has the name `ZodError` and a fixed message, without the value.
