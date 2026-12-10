## ADDED Requirements

### Requirement: The order editor links back to the customer record

The order page SHALL offer, above its heading, the shared `Voltar para` link named `Voltar para Ficha do cliente`, pointing to `/clientes/<customer code>` of the order's customer, with the code encoded for the address. Following it SHALL open that customer's record.

#### Scenario: Returning from a draft to its customer

- **WHEN** a seller opens the draft of customer `EX-C-9005` and selects `Voltar para Ficha do cliente`
- **THEN** the address is `/clientes/EX-C-9005` and the customer's record opens.
