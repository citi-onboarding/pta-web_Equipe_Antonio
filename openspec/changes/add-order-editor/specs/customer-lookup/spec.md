## MODIFIED Requirements

### Requirement: New orders remain unavailable with every reason

The `+ Novo pedido` action MUST remain keyboard-focusable. When eligibility reasons exist, it MUST be unavailable and activation MUST NOT navigate or send a request. Every reason SHALL appear on its own line in received order: `Novo pedido indisponível: o cliente tem títulos vencidos.`, `Novo pedido indisponível: cliente Bloqueado no ERP.`, `Novo pedido indisponível: cliente Inativo no ERP.`. When a SELLER has an eligible customer, the action SHALL create one draft and open it. Other roles SHALL NOT create a draft from the record.

#### Scenario: Individual and combined restrictions

- **WHEN** a consistent record has overdue titles, blocked status, inactive status, or both overdue titles and blocked status
- **THEN** the action exposes `aria-disabled="true"`, stays focusable and has no effect when activated
- **AND** all corresponding restriction messages are simultaneously visible in the received order and form its accessible description

#### Scenario: Eligible customer still awaits order assembly

- **WHEN** a SELLER sees an active customer with no overdue title, allowed orders and no reasons
- **THEN** the action is available, stays keyboard-focusable and creates one draft on activation instead of showing a release-date explanation

#### Scenario: Other roles cannot start an order

- **WHEN** a MANAGER or FINANCE user views an eligible customer
- **THEN** the record offers no active order creation and makes no order request

#### Scenario: Inconsistent eligibility is rejected

- **WHEN** an answer allows orders for a blocked customer, marks an active customer inactive in its reasons, omits the overdue reason despite an overdue title, or allows orders despite nonempty reasons
- **THEN** it shows only the generic error, without figures or an available order action

### Requirement: Invented examples are explicit and deterministic

The default customer source SHALL remain `example` for unrelated customer views; only `example` and `api` SHALL be accepted as `VITE_CUSTOMER_LOOKUP_SOURCE` build settings. In the seller's order flow, customer reads MUST use the API whenever `VITE_ORDERS_SOURCE` is `api`, including when the customer setting says `example`. Example customer records SHALL appear only when both settings are `example`. Every example list and record SHALL show `Dados de exemplo · os números reais entram quando o servidor estiver pronto` as a note and SHALL send no customer API request. API mode MUST hide the note and MUST never fall back to sample data. Examples SHALL satisfy the real contract, contain no customer/seller identities from the supplied client material, and behave like the server's matching and portfolio rules.

#### Scenario: Source setting and notices

- **WHEN** both settings are `example` and a seller opens customer search or a record
- **THEN** the sample note is visible and no customer API request is made
- **AND** `api` in either setting selects real seller customer reads without the sample note or failure fallback, while an invalid customer setting is rejected

#### Scenario: Sample search normalization and boundaries

- **WHEN** sample searches vary case, accents, code fragments, CNPJ digits/punctuation and surrounding spaces
- **THEN** name/code matching ignores case and accents, digit-only CNPJ comparison applies only to text containing digits and CNPJ punctuation, and surrounding spaces are ignored
- **AND** trimmed text shorter than two or longer than 100 characters fails with 400, matches are alphabetized by company name and limited to 20
- **AND** invented names carry their Portuguese accents and are still found by text typed without them

#### Scenario: Invented seller portfolio

- **WHEN** SELLER searches `pitanga` with both settings as `example`
- **THEN** exactly the invented `Obras Pitanga Ltda` customer from seller `Marina Teixeira` is returned, also visible to MANAGER
- **AND** SELLER cannot find other sellers' customers, opening foreign sample `EX-C-9999` returns 403, unknown codes return 404, and MANAGER and FINANCE can view all sample portfolios

#### Scenario: Samples remain current in Recife

- **WHEN** samples are read at `2026-11-30T02:30:00Z` and `2026-11-30T03:30:00Z`
- **THEN** their as-of dates follow Recife's respective days `2026-11-29` and `2026-11-30`, with Pitanga's overdue title dated twelve days earlier and marked `12 dias`
- **AND** all samples satisfy the real contract, including blocked, inactive, blocked-with-overdue, active-without-titles and negative-available-credit cases

#### Scenario: Sample identity provenance

- **WHEN** every sample company name, seller name, distinctive name word, CNPJ digit sequence and code is compared against the supplied commercial spreadsheets, titles CSV, order PDFs and contract PDFs
- **THEN** there are zero occurrences and that result is recorded with the delivered change evidence
