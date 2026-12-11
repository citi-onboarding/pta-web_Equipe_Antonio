## ADDED Requirements

### Requirement: Order mutations are not replayed after reconnection

The portal SHALL reject API draft creation initiated while offline without sending a request. Item replacement SHALL attempt the mutation without pausing for network reconnection. A failed offline replacement SHALL show the screen's existing save error and SHALL NOT be sent again when connectivity returns. The relevant action SHALL become available for a deliberate user retry.

A quantity change confirmed while offline during an earlier save SHALL NOT be sent automatically after reconnection. The earlier save SHALL still take effect if accepted by the server, and a later explicit online change SHALL be allowed.

#### Scenario: Offline draft creation

- **WHEN** a seller clicks `+ Novo pedido` while offline in API mode
- **THEN** `Sem conexão. Tente novamente quando a conexão voltar.` appears, no create request is sent before or after reconnection, and one later explicit click may create a draft

#### Scenario: Offline item replacement

- **WHEN** a seller replaces draft items while offline and the request fails
- **THEN** the existing save error appears, the page rereads the draft, reconnection does not repeat the replacement, and one later explicit click may replace the items

#### Scenario: Offline quantity change during a pending save

- **WHEN** a seller confirms a quantity change while offline, with a previous save still pending, and that previous save succeeds after reconnection
- **THEN** the previous save is confirmed and the offline quantity is never sent; an explicit online quantity change sends exactly one new replacement

### Requirement: Finance approval follows a consistent ceiling response

The finance queue SHALL show `Aprovar` and its confirmation only when `withinApprovalCeiling` is true and `exceedsBasisPoints` is a non-null integer no greater than 2,000. Otherwise it SHALL show the existing board notice and keep `Recusar` available. A malformed cross-field combination SHALL NOT hide other queue rows.

#### Scenario: Contradictory or over-ceiling response

- **WHEN** a queue row says approval is within ceiling but excess is null or above 2,000 basis points, or says it is outside the ceiling
- **THEN** the row has no approval control, shows the board notice, preserves refusal, and sends no approval request

#### Scenario: Approval boundary

- **WHEN** the server says the row is within ceiling and excess is exactly 2,000 basis points
- **THEN** approval remains available

### Requirement: Finance queue reads recover after transient failures

The finance queue query SHALL retry a failed read once. After both attempts fail following a decision, the error state SHALL offer `Atualizar` to reread the queue and release the decision lock after a successful response. An initial load failure SHALL still offer `Tentar de novo`.

#### Scenario: Retry after both read attempts fail

- **WHEN** both the initial queue reread and its one automatic retry fail after a decision, then `Atualizar` succeeds
- **THEN** the queue returns, decision controls unlock, and no second decision request is sent
