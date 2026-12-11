## ADDED Requirements

### Requirement: Order mutations are not replayed after reconnection

The portal SHALL attempt draft creation and item replacement without pausing the mutation for network reconnection. A failed offline attempt SHALL show the screen's existing error and SHALL NOT be sent again when connectivity returns. The relevant action SHALL become available for a deliberate user retry.

#### Scenario: Offline draft creation

- **WHEN** a seller creates a draft while offline and the request fails
- **THEN** the existing create error appears, reconnection does not repeat the request, and one later explicit click may create a draft

#### Scenario: Offline item replacement

- **WHEN** a seller replaces draft items while offline and the request fails
- **THEN** the existing save error appears, the page rereads the draft, reconnection does not repeat the replacement, and one later explicit click may replace the items

### Requirement: Finance approval follows a consistent ceiling response

The finance queue SHALL show `Aprovar` and its confirmation only when `withinApprovalCeiling` is true and `exceedsBasisPoints` is a non-null integer no greater than 2,000. Otherwise it SHALL show the existing board notice and keep `Recusar` available. A malformed cross-field combination SHALL NOT hide other queue rows.

#### Scenario: Contradictory or over-ceiling response

- **WHEN** a queue row says approval is within ceiling but excess is null or above 2,000 basis points, or says it is outside the ceiling
- **THEN** the row has no approval control, shows the board notice, preserves refusal, and sends no approval request

#### Scenario: Approval boundary

- **WHEN** the server says the row is within ceiling and excess is exactly 2,000 basis points
- **THEN** approval remains available

### Requirement: Finance queue reads recover after transient failures

The finance queue query SHALL retry a failed read once. The error state SHALL remain available after both attempts fail; its `Tentar de novo` action SHALL reread the queue and release the decision lock after a successful response.

#### Scenario: Retry after both read attempts fail

- **WHEN** both the initial queue reread and its one automatic retry fail after a decision, then `Tentar de novo` succeeds
- **THEN** the queue returns, decision controls unlock, and no second decision request is sent
