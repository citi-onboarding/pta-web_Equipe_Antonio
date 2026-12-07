## MODIFIED Requirements

### Requirement: A blocked send shows its reason

When the server blocks a send only for credit, the portal SHALL show `Bloqueado por crédito: disponível R$ A · pedido R$ T · passou R$ E` with the server's figures. For other sets of reasons it SHALL show `Envio bloqueado` with one line per reason: `Acima do limite: disponível R$ A · pedido R$ T · passou R$ E`, `O cliente tem título vencido.`, `O cliente está inativo no ERP.`, `O cliente está bloqueado no ERP.` or `O cliente não foi encontrado no ERP.`, with figures only for the credit limit. The notice SHALL disappear when items change, a new send starts, or the order is forwarded to finance. A `CREDIT_BLOCKED` order opened later SHALL show `Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: disponível R$ A · pedido R$ T · passou R$ E` from the current credit, without the last part when nothing exceeds it, and its credit card SHALL add `O bloqueio usou o crédito do momento do envio.`, since today's credit leaves out orders in transit and may show more than the total. The owner seller of a `CREDIT_BLOCKED` order SHALL get the control `Encaminhar ao financeiro` (see the forwarding requirement); no send control SHALL exist for it.

#### Scenario: T05 Blocked by credit

- **WHEN** a send is blocked only for credit with available 2500000, total 2680000 and excess 180000 cents
- **THEN** the alert reads `Bloqueado por crédito: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00`, no send control remains, and the owner seller gets `Encaminhar ao financeiro` once the read says `CREDIT_BLOCKED`
- **WHEN** a `CREDIT_BLOCKED` order is loaded with that available amount and excess
- **THEN** it reads `Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00`
- **WHEN** available is 3000000 and nothing exceeds it
- **THEN** it reads `Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: disponível R$ 30.000,00 · pedido R$ 26.800,00` and the credit card adds `O bloqueio usou o crédito do momento do envio.`

#### Scenario: T08 Other block reasons

- **WHEN** a send is blocked for overdue receivables, an inactive, blocked or missing customer, or the credit limit together with another reason
- **THEN** each reason shows its own text, figures appear only for the credit limit, the draft stays editable and the notice disappears after an item change or a new send

## ADDED Requirements

### Requirement: The owner seller forwards a credit-blocked order to finance

The portal SHALL show `Encaminhar ao financeiro` only to a SELLER on an order with status `CREDIT_BLOCKED`, with credit information and `isOwner` not false, regardless of whether sending is enabled. The button SHALL open, in the same page, a labeled `Justificativa` field with a character count, `Enviar ao financeiro` and `Cancelar`. The justification SHALL be trimmed, have 10 to 500 characters, and be sent as exactly `{ "justification": <text> }` to `POST /api/v1/orders/{id}/forward`; invalid text SHALL send nothing and show `Escreva pelo menos 10 caracteres.` or `Use até 500 caracteres.` next to the field. The sending button SHALL lock from the first click until the answer. After success the portal SHALL reread the order and show `Aguardando financeiro`, and SHALL clear the blocked-send alert. A failed forward SHALL show a fixed Portuguese message, reread the order and never repeat by itself.

#### Scenario: T01 The owner forwards the order

- **WHEN** the owner seller opens a `CREDIT_BLOCKED` order, clicks `Encaminhar ao financeiro` and sends a justification padded with spaces
- **THEN** exactly one forward request goes out with the trimmed text, the order is reread and the notice reads `Aguardando financeiro` with no forward button left

#### Scenario: T02 Justification length

- **WHEN** the text is `ok`, 9 characters, only spaces or 501 characters
- **THEN** the matching message shows, nothing is sent and the typed text stays
- **WHEN** the text has exactly 10 or exactly 500 characters
- **THEN** one request goes out

#### Scenario: T03 Only a limit-only block can be forwarded

- **WHEN** the order is `DRAFT` after a send blocked by an overdue title, an inactive or blocked customer, or the credit limit together with another reason, or is `SENDING`, `SENT`, `SEND_ERROR`, `AWAITING_FINANCE`, `APPROVED` or `REJECTED`
- **THEN** no forward control exists and no forward request goes out

#### Scenario: T04 Roles and ownership

- **WHEN** a MANAGER or FINANCE user opens the order, or a SELLER with `isOwner` false or without credit information
- **THEN** no forward control exists
- **WHEN** sending is disabled and the owner seller opens a `CREDIT_BLOCKED` order
- **THEN** the forward control still exists

#### Scenario: T05 Forward errors

- **WHEN** the server answers `409 order-not-forwardable`, `403`, `404`, `400`, `503`, a network error, a timeout, a body outside the contract or an unknown 409
- **THEN** a fixed Portuguese message shows, the order is reread, exactly one request was sent and no server text appears on screen, console or error report

#### Scenario: T06 Double click

- **WHEN** the seller double-clicks `Enviar ao financeiro`, or presses Enter twice
- **THEN** exactly one request goes out and the button stays locked until the answer

#### Scenario: T22 Forward after a blocked send on the same page

- **WHEN** the owner seller forwards an order whose blocked-send alert is on screen
- **THEN** only `Aguardando financeiro` remains and no `Bloqueado por crédito` alert is shown

### Requirement: Finance users read the queue of orders waiting for a decision

The portal SHALL show, at `/fila-do-financeiro` for FINANCE and MANAGER, the orders returned by `GET /api/v1/finance-queue` in the server order (oldest first), each with customer name and code, seller, total, available limit, excess, justification and waiting time. Money SHALL be shown only through the shared reais formatter (a negative available with the minus sign, a zero excess as `R$ 0,00`). The justification SHALL be plain text. The waiting time SHALL read `há menos de 1 min`, `há N min`, `há N h` or `há N d`, rounded down, with a `<time>` element carrying the exact Recife date and time; the page SHALL reread when it opens, after each decision and on `Atualizar`, with no polling. The response SHALL be validated; an invalid response SHALL show the read error, never partial rows. The states SHALL read `Carregando a fila…`, `Nenhum pedido aguardando o financeiro.` and `Não foi possível carregar a fila.` with `Tentar de novo`. The layout SHALL not scroll horizontally at 390 px, whatever the length of a justification.

#### Scenario: T07 Rows

- **WHEN** FINANCE or MANAGER opens the queue with three orders
- **THEN** the rows keep the server order and show customer, code, seller, `R$ 26.800,00`, `R$ 25.000,00`, `R$ 1.800,00`, the justification as literal text and `há 2 h`; a negative available shows `−R$ 1.200,00`

#### Scenario: T08 Queue states

- **WHEN** the answer is empty, pending, `500`, a network error, `403`, or outside the schema
- **THEN** the matching state shows, no row of an invalid answer is rendered, and `Tentar de novo` or `Atualizar` rereads without sending a decision

#### Scenario: T18 Waiting label

- **WHEN** the waiting time is 59 s, 60 s, 59 min, 60 min, 23 h 59 min, 24 h or negative (clock skew)
- **THEN** the label is `há menos de 1 min`, `há 1 min`, `há 59 min`, `há 1 h`, `há 23 h`, `há 1 d` and `há menos de 1 min`

### Requirement: Finance users approve or reject with confirmation in the page

Each queue row SHALL offer `Aprovar` and `Recusar`, whose accessible names include the customer. `Aprovar` SHALL open in the row `Quem autorizou (opcional)` (trimmed, up to 120 characters; empty means no request body, otherwise exactly `{ "authorizedBy": <text> }`) and `Confirmar aprovação` / `Cancelar`. `Recusar` SHALL open `Motivo da recusa` (trimmed, 10 to 500 characters, sent as `{ "reason": <text> }`) and `Confirmar recusa` / `Cancelar`. No browser dialog SHALL be used. No amount, price or total SHALL be sent. While a decision is in flight, including after the user leaves and returns to the page, every decision button of the page SHALL be locked. After an uncertain answer (network error, timeout, `500` or a body outside the contract) the buttons SHALL stay locked until a later read of the queue succeeds. The portal SHALL never repeat a decision by itself. After success the queue, the order and the orders list SHALL be reread.

#### Scenario: T09 Approve

- **WHEN** FINANCE opens `Aprovar`, types `  Diretoria – Rafael  ` and confirms
- **THEN** exactly one approve request goes out with `{"authorizedBy":"Diretoria – Rafael"}`, the page says the order was approved and sent to the ERP with its number, and the row leaves after the queue is reread; with an empty field the request has no body; `valuesChanged` true adds the warning that the ERP applied other prices; `Cancelar` sends nothing

#### Scenario: T10 Double click

- **WHEN** the user double-clicks `Confirmar aprovação` or `Confirmar recusa`, or presses Enter twice, or leaves and returns while the answer is pending
- **THEN** exactly one request goes out and every decision button stays locked until the answer

#### Scenario: T11 Authorized-by length

- **WHEN** `Quem autorizou` has 120 characters
- **THEN** the request goes out
- **WHEN** it has 121
- **THEN** `Use até 120 caracteres.` shows and nothing is sent

#### Scenario: T12 Reject

- **WHEN** the reason is empty, only spaces, 9 or 501 characters
- **THEN** the matching message shows and nothing is sent
- **WHEN** the reason has 10 characters
- **THEN** one request goes out with the trimmed reason and the row leaves after the queue is reread

#### Scenario: T13 Already decided

- **WHEN** approve or reject answers `409 order-not-awaiting-finance`, or approve answers `409 order-being-sent`
- **THEN** the page shows `Este pedido já foi decidido.` with no technical text and rereads the queue
- **WHEN** reject answers `order-being-sent` or an unknown 409 type
- **THEN** only the generic message shows
- **WHEN** approve answers `409 customer-not-eligible`
- **THEN** one line per reason shows, the row stays and `Recusar` still works

#### Scenario: T14 Approve failures

- **WHEN** approve answers `422 order-refused-by-erp`, `503 order-send-failed`, an untyped `503`, `429`, `403`, `404`, `400`, a network error, a timeout, `500` or a body outside the contract
- **THEN** each shows its own fixed Portuguese message (the refusal shows the server's Portuguese detail as plain text and says the order went back to draft), the queue is reread, uncertain answers keep the buttons locked until that read succeeds, and no body, title or instance reaches the screen, console or error report

#### Scenario: T21 Reject failures

- **WHEN** reject answers `400`, `403`, `404`, `429`, a network error, a timeout, `500`, `503` or a body outside the contract
- **THEN** each shows its own fixed Portuguese message, the queue is reread, uncertain answers keep the buttons locked until that read succeeds, nothing repeats, and no server text reaches the screen, console or error report

### Requirement: Every reader sees the finance status of an order

While an order is `AWAITING_FINANCE`, the order page SHALL show for every reader a notice `Aguardando financeiro`. While it is `REJECTED` and the `AWAITING_FINANCE → REJECTED` entry is the last of the history, the page SHALL show `Recusado pelo financeiro: <reason>` as an alert with the reason as plain text, or `Recusado pelo financeiro.` when there is no reason. The note of an older rejection SHALL NOT show once the order is no longer `REJECTED`.

#### Scenario: T16 Waiting and rejected orders

- **WHEN** a seller or manager opens an `AWAITING_FINANCE` order
- **THEN** the notice `Aguardando financeiro` shows
- **WHEN** they open a `REJECTED` order whose last entry has the note `Cliente com título vencido há 40 dias`
- **THEN** `Recusado pelo financeiro: Cliente com título vencido há 40 dias` shows as plain text
- **WHEN** the rejected order has no note
- **THEN** `Recusado pelo financeiro.` shows

### Requirement: The sample source mirrors the finance contract

With `VITE_ORDERS_SOURCE` set to the sample source, forward, queue, approve and reject SHALL answer without any HTTP request, in the shapes of the API and parsed with the same schemas, with the same `ApiError` shapes: `403` for a role without access, `409 order-not-forwardable` and `409 order-not-awaiting-finance` for a wrong status. Approving SHALL leave the order `SENT` with a number and history entries without a name; rejecting SHALL leave it `REJECTED` with the reason as the note.

#### Scenario: T17 Sample flow

- **WHEN** a sample draft blocked by limit is forwarded, FINANCE reads the queue, approves one order and rejects another
- **THEN** no HTTP request is made, the forwarded draft appears in the queue with its justification, the approved order is `SENT` with a number and the rejected one shows its reason to the seller

#### Scenario: T19 Cache after a decision

- **WHEN** an order is decided in the queue and the same user opens the order afterwards
- **THEN** the order page shows the new status

### Requirement: The finance flow remains usable across themes and widths

The forward panel, the queue, the confirmation panels and the finance notices SHALL pass axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) in light and dark at 390 and 1280 px, SHALL work by keyboard, SHALL not show status by color alone and SHALL not scroll horizontally at 390 px.

#### Scenario: T20 End to end in sample mode

- **WHEN** FINANCE opens the queue by keyboard, opens `Aprovar` and confirms with Enter
- **THEN** the row leaves, and axe finds no violation on the queue with and without each confirmation panel, on the order page with the forward panel and its validation error, and on a rejected order
