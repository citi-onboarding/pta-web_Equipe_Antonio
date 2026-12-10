## Purpose

Lets the sales manager read, per Recife month, whether the portal reduces retyping and whether triage and contacts produce results, with the coverage of every figure.

## ADDED Requirements

### Requirement: Portal share of ERP orders

The portal SHALL show, per month, the portal order count, the ERP order count and the share exactly as the server sends them. It MUST NOT compute a percentage in the browser. The share SHALL be `shareBasisPoints / 100`, in pt-BR with up to two decimals. When `shareBasisPoints` is null the portal SHALL show `Indisponível` and the reason text, and still show the portal order count.

#### Scenario: Share given

- **WHEN** a month has `portalOrders` 10, `erpOrders` 20 and `shareBasisPoints` 5000
- **THEN** the portal shows `50%` and `10 de 20 pedidos do ERP`, with the period and the update time in Recife time

#### Scenario: Share unavailable with a reason

- **WHEN** `shareBasisPoints` is null with each possible reason
- **THEN** the portal shows `Indisponível` and the text of that reason (`erp_count_not_started`, `erp_count_partial`, `erp_order_date_missing`, `erp_order_listing_unordered`, `erp_count_zero`, `erp_count_below_portal`, `portal_writes_off`), and the portal order count stays visible

### Requirement: Blocks before their source was measured

The portal SHALL show a block that is null as `Sem medição neste mês` with `Medido desde <data>` or `Ainda sem medição`, and MUST NOT show it as zero. A figure of zero SHALL be shown as `0`.

#### Scenario: Null block

- **WHEN** a month has a null `triageCorrections` block
- **THEN** the portal shows `Sem medição neste mês` and when that source began to be measured, not `0`

#### Scenario: Null portal share block

- **WHEN** a month has a null `portalShare` block
- **THEN** the card shows `Sem medição neste mês` with `Medido desde` from the orders source, never a message that reads as zero orders

#### Scenario: Zero block

- **WHEN** a block has zero for every count
- **THEN** the portal shows `0`

#### Scenario: Contracts confirmed before corrections were recorded

- **WHEN** a month has `contractsNotMeasured` above zero
- **THEN** the triage card says how many confirmed contracts are left out of the contract figures, and says nothing when it is zero

### Requirement: Credit blocks are the credit-limit blocks only

The portal SHALL label `blockedOrders` as `Barrados pelo limite de crédito` and SHALL say, in the credit card, that orders refused for overdue titles or an inactive customer are not counted, because they stay in draft and leave no record.

#### Scenario: Credit-limit blocks

- **WHEN** a month has `blockedOrders` 3
- **THEN** the portal shows `Barrados pelo limite de crédito` 3 and the sentence that refusals by overdue titles or an inactive customer are not counted

### Requirement: Every source says since when it is measured

The portal SHALL show once, under the pending finance stock, the line `Fontes medidas desde:` with the day each source began to be measured (orders, ERP order count, PDF imports, contract corrections, churn contacts), or `ainda sem medição` for a source without a date, so that a month in which a source began is read as partial. The portal MUST NOT reconstruct a past.

#### Scenario: Sources line

- **WHEN** the server answers with `measuredSince` dates for some sources and null for others
- **THEN** the portal shows each source with its date or `ainda sem medição`, even when no block of any month is null

### Requirement: Churn contacts are an association

The portal SHALL show the contacted customers, those who bought afterwards and those `ainda em observação`, with the sentence `Clientes que compraram depois do contato (até 90 dias). Isso não mostra que o contato causou a compra.` The portal MUST NOT claim that a contact caused a purchase.

#### Scenario: Contacts card

- **WHEN** a month has `churnContacts`
- **THEN** the card shows the three counts and the sentence, and the word `causou` appears only negated

### Requirement: Period filter

The portal SHALL send no query on the first load and show the period the server returns. Choosing a period SHALL request `from` and `to` once. The portal SHALL NOT let the user choose more than 12 months or an end before the start, and SHALL show `Período inválido.` when the server answers 400. The current month SHALL carry the chip `Mês em andamento`.

#### Scenario: First load and a chosen period

- **WHEN** the manager opens the screen and then chooses `out/2026` to `dez/2026`
- **THEN** the first request has no query, the screen shows the server's month, and the second request is `from=2026-10&to=2026-12` exactly once

#### Scenario: Impossible choices and a 400

- **WHEN** the end is before the start, the span exceeds 12 months, or the server answers 400
- **THEN** the filter does not offer the impossible choice, and a 400 shows `Período inválido.`

### Requirement: States of the screen

The portal SHALL show a loading state, an error state with one retry, `Nenhum dado neste período.` when every block of every month is null, an error state for a response that fails validation, and the sample-data notice in example mode. It SHALL show the pending finance stock as `Pedidos aguardando o financeiro agora: N`, apart from the months. It MUST NOT offer an export.

#### Scenario: Loading, failure, empty and invalid body

- **WHEN** the request is pending, fails, returns only null blocks, or returns a body without `generatedAt`
- **THEN** the portal shows loading, the error with a retry that makes one new request, `Nenhum dado neste período.` together with the pending finance stock and the `Fontes medidas desde:` line, and the error state, respectively

#### Scenario: Example source

- **WHEN** the source is the example
- **THEN** the portal shows the sample notice, the filter works by keyboard, there is no horizontal overflow at 390 px and 1280 px in light and dark, axe finds no violation, and no export control exists
