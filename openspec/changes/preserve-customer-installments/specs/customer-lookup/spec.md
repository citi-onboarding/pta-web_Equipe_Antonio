## ADDED Requirements

### Requirement: Display every installment in the customer record

The portal SHALL render each supplied installment as a separate list entry, including when a title number appears more than once.

#### Scenario: Installments share a title number

- **WHEN** the record contains installments with the same title number and different amounts
- **THEN** each installment is shown with its own amount
