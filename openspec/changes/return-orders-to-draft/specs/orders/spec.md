## ADDED Requirements

### Requirement: An eligible seller can return an order to draft

The order detail SHALL show `Voltar ao rascunho` only when the detail response sets `canReturnToDraft` to true. Activating it SHALL send one bodyless return request, prevent duplicate activation while pending, and refresh the order on either outcome. A confirmed return SHALL clear the current send notice, refresh the order and its history and the orders list, and stop follow-up once a read confirms DRAFT. The order SHALL follow the existing draft access rules for editing.

#### Scenario: S3-12 T06 T07 The server grants the action

- **WHEN** a seller opens a CREDIT_BLOCKED or REJECTED order with the flag true and activates the action
- **THEN** one POST goes to `/api/v1/orders/{id}/back-to-draft` without a body, the order is reread and an owner sees the editor
- **WHEN** the detail reports false or omits the flag
- **THEN** no return action or request is available

#### Scenario: S3-12 T08 T11 T12 Recover a failed or stuck send

- **WHEN** an eligible seller activates the action twice before the first answer
- **THEN** one return request is sent
- **WHEN** an eligible SEND_ERROR or SENDING order is returned and the current read confirms DRAFT
- **THEN** its history shows the transition to Rascunho and periodic follow-up stops
- **WHEN** the current seller is not the creator
- **THEN** the returned order stays read-only and the action disappears
- **WHEN** a successful return follows a blocked send in the same page
- **THEN** the earlier blocked-send notice disappears

### Requirement: Return failures explain what the seller can do

The return action SHALL display these fixed messages by response status and problem type. Session errors follow the existing authenticated session behavior. Server details, titles and instances SHALL stay out of the notice.

| Answer                                                                     | Notice                                                                            |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 400 or 415                                                                 | Não foi possível voltar o pedido ao rascunho.                                     |
| 403                                                                        | Só o vendedor do cliente pode voltar este pedido ao rascunho.                     |
| 404                                                                        | Pedido não encontrado.                                                            |
| 409 `order-erp-presence-unknown`                                           | Ainda não dá para saber se o pedido está no ERP. Tente de novo em alguns minutos. |
| 409 `order-in-erp`, owner                                                  | O pedido está no ERP. Use Tentar de novo para registrá-lo.                        |
| 409 `order-in-erp`, other eligible seller                                  | O pedido está no ERP e não pode voltar ao rascunho.                               |
| 409 `order-being-sent`                                                     | O pedido ainda está sendo enviado. Aguarde alguns segundos e tente de novo.       |
| 409 `order-not-returnable`                                                 | Este pedido não pode voltar ao rascunho agora.                                    |
| 429                                                                        | Muitas tentativas. Aguarde um minuto.                                             |
| 503 with no specific problem type                                          | O envio de pedidos está desligado agora.                                          |
| Unknown, network failure, other server failure or invalid success response | Não foi possível confirmar a volta ao rascunho. Confira o status do pedido.       |

#### Scenario: S3-12 T07 T08 T11 T13 A return is denied or uncertain

- **WHEN** the return answers with any failure above
- **THEN** the matching notice appears, the portal rereads the order and shows the status reported by the API

### Requirement: Example orders demonstrate return and the approval ceiling

Example mode SHALL present one approvable order and one whose excess is 32% of the limit. It SHALL follow the same return and approval contracts without HTTP traffic, with permission determined by the synthetic seller, portfolio and order status. A successful example return SHALL record a history entry and show the ERP check note for a failed or stuck send.

#### Scenario: S3-12 T12 T14 Example behavior

- **WHEN** an example order exceeds the ceiling
- **THEN** approval returns the ceiling conflict with all four figures and the order stays waiting
- **WHEN** an example order has exactly 20% excess, exceeds that ratio by a cent, has positive excess with no limit, has zero excess with no limit, or exceeds a three-cent limit by one cent
- **THEN** the respective basis points and eligibility are 2000 and allowed, 2001 and denied, null and denied, zero and allowed, and 3334 and denied
- **WHEN** an eligible sample order is returned
- **THEN** the next read shows Rascunho and its history entry without an HTTP request

### Requirement: Return and finance changes remain accessible

The return action and finance controls SHALL work by keyboard in the light and dark themes at phone and desktop widths. Both pages SHALL fit within the viewport horizontally and pass automated WCAG 2 and 2.1 A and AA accessibility checks.

#### Scenario: S3-12 T10 Use the changed flows in both themes and widths

- **WHEN** FINANCE opens the example queue and a SELLER returns a sample credit-blocked order by keyboard at 390 px and 1280 px in light and dark
- **THEN** eligible actions are operable, the 32% card has no approval action, the return shows a draft, and neither view has horizontal overflow or axe violations

## MODIFIED Requirements

### Requirement: Show credit and review information beside the total

The portal SHALL show the confirmed total and current available credit together in reais. It SHALL warn when the order exceeds available credit, without making a credit or submission decision. An item marked by the server as needing review SHALL display `Para revisão`; no metre conversion SHALL be performed in the browser.

#### Scenario: Credit changes with the draft

- **WHEN** a confirmed replacement changes the total across the available amount
- **THEN** the total and available amount update together, with an over-limit warning above the limit and no warning at or below it

#### Scenario: Metre item

- **WHEN** the server returns a line with `needsReview` true
- **THEN** that line shows `Para revisão` and the received quantity and price stay unchanged

#### Scenario: Server decides the over-limit warning

- **WHEN** a confirmed order reports `credit.exceedsCents` above zero
- **THEN** the warning shows that amount, and no warning appears when it is zero

#### Scenario: S3-12 T09 Credit provenance in a draft

- **WHEN** the draft editor shows credit
- **THEN** it shows `O número que vale é o do envio.`
- **WHEN** the detail supplies ERP or synchronized provenance
- **THEN** it explains that available credit deducts orders in transit, and synchronized provenance also shows `Números da última sincronização com o ERP.`
- **WHEN** the detail omits provenance or an item replacement supplies credit without provenance
- **THEN** the transit and synchronization lines are absent until a detail read supplies provenance

### Requirement: A blocked send shows its reason

When the server blocks a send only for credit, the portal SHALL show `Bloqueado por crédito: disponível R$ A · pedido R$ T · passou R$ E` with the server's figures. For other sets of reasons it SHALL show `Envio bloqueado` with one line per reason: `Acima do limite: disponível R$ A · pedido R$ T · passou R$ E`, `O cliente tem título vencido.`, `O cliente está inativo no ERP.`, `O cliente está bloqueado no ERP.` or `O cliente não foi encontrado no ERP.`, with figures only for the credit limit. The notice SHALL disappear when items change, a new send starts, or the order is forwarded to finance or returned to draft. A `CREDIT_BLOCKED` order opened later with live ERP provenance SHALL show `Bloqueado por crédito no envio. Crédito de agora, com os pedidos em trânsito: disponível R$ A · pedido R$ T · passou R$ E` from the current credit, without the last part when nothing exceeds it, and its credit card SHALL add `O bloqueio usou o crédito do momento do envio.`, since the credit figures can change since submission. With synchronized provenance the heading SHALL instead read `Bloqueado por crédito no envio. Crédito da última sincronização, com os pedidos em trânsito:`. When older responses omit credit provenance, the existing heading for credit without the in-transit deduction SHALL remain. The owner seller of a `CREDIT_BLOCKED` order SHALL get the control `Encaminhar ao financeiro` (see the forwarding requirement); no send control SHALL exist for it.

#### Scenario: T05 Blocked by credit

- **WHEN** a send is blocked only for credit with available 2500000, total 2680000 and excess 180000 cents
- **THEN** the alert reads `Bloqueado por crédito: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00`, no send control remains, and the owner seller gets `Encaminhar ao financeiro` once the read says `CREDIT_BLOCKED`
- **WHEN** a `CREDIT_BLOCKED` order is loaded with live ERP provenance and that available amount and excess
- **THEN** it reads `Bloqueado por crédito no envio. Crédito de agora, com os pedidos em trânsito: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00`
- **WHEN** live ERP provenance is supplied, available is 3000000 and nothing exceeds it
- **THEN** it reads `Bloqueado por crédito no envio. Crédito de agora, com os pedidos em trânsito: disponível R$ 30.000,00 · pedido R$ 26.800,00` and the credit card adds `O bloqueio usou o crédito do momento do envio.`

#### Scenario: T08 Other block reasons

- **WHEN** a send is blocked for overdue receivables, an inactive, blocked or missing customer, or the credit limit together with another reason
- **THEN** each reason shows its own text, figures appear only for the credit limit, the draft stays editable and the notice disappears after an item change or a new send

#### Scenario: S3-12 T09 Credit provenance after a blocked send

- **WHEN** a CREDIT_BLOCKED order is read with live ERP or synchronized credit
- **THEN** the notice names the current source and says that the figures include the in-transit deduction

### Requirement: The finance queue follows the approved board

The finance queue SHALL show `Crédito · pedidos acima do limite` above its title and `Pedidos que passaram do limite do cliente e esperam uma decisão, do mais antigo para o mais novo.` below it, and with sample orders the note `Dados de exemplo · estes pedidos não vêm do servidor.`, as the order list has. Once the queue is read, a line SHALL count the orders as `1 pedido aguardando` or `<n> pedidos aguardando`, beside `Atualizar`. Each order SHALL be one card in a list named `Pedidos aguardando o financeiro`, with the customer's name, `<code> · <seller>`, `Ver pedido`, the waiting time as a status, `Limite`, `Total`, `Disponível` and `Passou` as figures, a decorative bar that splits the available part from the excess, the `Justificativa`, and the decision controls. The bar SHALL show no available part when the available amount is zero or negative and SHALL stay whole when both amounts are zero.

#### Scenario: Heading and count

- **WHEN** a finance user opens a queue with three orders
- **THEN** the eyebrow and the subtitle appear around the title and `3 pedidos aguardando` appears beside `Atualizar`

#### Scenario: The bar of an order

- **WHEN** an order has R$ 1.800,00 available and passes it by R$ 1.800,00, and another has −R$ 1.200,00 available
- **THEN** the first bar is split in two equal parts and the second has only the excess part

#### Scenario: S3-12 T01 T02 T05 Limit and excess share

- **WHEN** the queue reports a limit of 10000000 cents, a total of 6000000 cents, an excess of 1500000 cents and 1500 basis points
- **THEN** the card shows `R$ 100.000,00`, `R$ 60.000,00` and `R$ 15.000,00 · 15% do limite`
- **WHEN** the excess is positive and the server returns 2000, 2001, 3200 or null basis points
- **THEN** the excess annotation is respectively `20% do limite`, `20,01% do limite`, `32% do limite` or `sem limite`
- **WHEN** the API response omits any required ceiling field
- **THEN** the queue shows its read error

### Requirement: Finance users approve or reject with confirmation in the page

Each queue card SHALL offer `Recusar` and SHALL offer `Aprovar` only when the server reports the order within the approval ceiling. The actions include the customer in their accessible names. The decision panel SHALL summarize the credit limit, order total and any positive excess share. `Aprovar` SHALL open in the row `Quem autorizou (opcional)` (trimmed, up to 120 characters; empty means no request body, otherwise exactly `{ "authorizedBy": <text> }`) and `Confirmar aprovação` / `Cancelar`. `Recusar` SHALL open `Motivo da recusa` (trimmed, 10 to 500 characters, sent as `{ "reason": <text> }`) and `Confirmar recusa` / `Cancelar`. No browser dialog SHALL be used. No amount, price or total SHALL be sent. While a decision is in flight, including after the user leaves and returns to the page, every decision button of the page SHALL be locked. After a successful decision, and after an uncertain answer (network error, timeout, `500`, an untyped `503` or a body outside the contract), the buttons SHALL stay locked until a later read of the queue succeeds, also when that read starts the queue again after the cache dropped it. The portal SHALL never repeat a decision by itself. After success the queue, the order and the orders list SHALL be reread.

#### Scenario: T09 Approve

- **WHEN** FINANCE opens `Aprovar`, types `  Diretoria – Rafael  ` and confirms
- **THEN** exactly one approve request goes out with `{"authorizedBy":"Diretoria – Rafael"}`, the page says the order was approved and sent to the ERP with its number, and the row leaves after the queue is reread; with an empty field the request has no body; `valuesChanged` true adds the warning that the ERP applied other prices; `Cancelar` sends nothing

#### Scenario: T10 Double click

- **WHEN** the user double-clicks `Confirmar aprovação` or `Confirmar recusa`, or presses Enter twice, or leaves and returns while the answer is pending
- **THEN** exactly one request goes out and every decision button stays locked until the answer
- **WHEN** an approval succeeds while another order of the same customer is in the queue, and the reread of the queue is slow
- **THEN** every decision button stays locked until the reread ends, and the decided row leaves with it
- **WHEN** an uncertain answer arrives while the user is away and the cache drops the queue before the user comes back
- **THEN** the buttons are free once the queue is read again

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
- **THEN** one line per reason shows, followed by `O pedido continua na fila. Se a situação do cliente não mudar, recuse com o motivo para avisar o vendedor.`, the row stays and `Recusar` sends exactly one rejection

#### Scenario: T14 Approve failures

- **WHEN** approve answers `422 order-refused-by-erp`, `503 order-send-failed`, an untyped `503`, `429`, `403`, `404`, `400`, a network error, a timeout, `500` or a body outside the contract
- **THEN** each shows its own fixed Portuguese message (the refusal shows the server's Portuguese detail as plain text and says the order went back to draft), the queue is reread, uncertain answers keep the buttons locked until that read succeeds (the untyped `503` says sending is unavailable and nothing was sent, and locks them too; `503 order-send-failed` does not lock), `429` reads `Muitas aprovações em pouco tempo. Aguarde um minuto e tente de novo.`, no body, title or instance reaches the screen, console or error report, and a body outside the contract or an unknown answer is reported once, with its status only

#### Scenario: T21 Reject failures

- **WHEN** reject answers `400`, `403`, `404`, `429`, a network error, a timeout, `500`, `503` or a body outside the contract
- **THEN** each shows its own fixed Portuguese message, the queue is reread, uncertain answers (`503` included, which says the rejection could not be confirmed) keep the buttons locked until that read succeeds, `429` reads `Muitas recusas em pouco tempo. Aguarde um minuto e tente de novo.`, nothing repeats, no server text reaches the screen, console or error report, and a body outside the contract or an unknown answer is reported once, with its status only

#### Scenario: S3-12 T01 T03 T05 Ceiling controls

- **WHEN** the server reports a 15% excess within the ceiling
- **THEN** both actions appear with the limit, order total and excess share
- **WHEN** the API reports the order over the ceiling at 32% or with null basis points
- **THEN** the approval action and form are absent, rejection remains usable and the notice reads `Precisa da diretoria: passa 32% do limite` or `Precisa da diretoria: o cliente está sem limite de crédito.` respectively

#### Scenario: S3-12 T04 A previously eligible approval exceeds the ceiling

- **WHEN** approve answers `409 order-over-approval-ceiling` with the four valid credit figures
- **THEN** the matching board notice appears, no success is shown and the queue is reread
- **WHEN** that conflict contains an invalid body
- **THEN** the generic approval failure appears
