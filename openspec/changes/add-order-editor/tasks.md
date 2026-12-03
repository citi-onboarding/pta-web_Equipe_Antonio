## 1. SDD

- [x] 1.1 Validate proposal, order and customer-lookup delta specs, design, and the S2-02 OpenAPI; record Gate 1.
- [x] 1.2 Specify visibility after a refused replacement and recovery after an unconfirmed replacement.
- [x] 1.3 After the manager review, specify invalid order ids and 400 reads as missing orders without retry, quantity fields returning to the confirmed quantity after a failed replacement, and the `Pedido` title outside draft.

## 2. Red

- [x] 2.1 Write failing API/schema and source-selection tests for authenticated calls, no price in the request, invalid responses, and example behavior.
- [x] 2.2 Write failing interaction tests for creation, seller route guard, product search, quantity and 50-line limits, confirmed totals/credit, failed requests and revisit.
- [x] 2.3 Write a failing Playwright + axe route test for keyboard operation and the two color schemes.
- [x] 2.4 Add a local automated provenance comparison for customer and product samples against the supplied client materials; resolve any collision and record zero matches.

- [x] 2.5 After review, write tests for repeated creation and add while pending, an older read answering after a confirmed replacement, and sample orders with API customers.
- [x] 2.6 Prove that a denied replacement leaves details visible during a pending read and that an unconfirmed replacement allows another edit before the server confirms the draft.
- [x] 2.7 Write failing tests for an invalid order id and a 400 read, a refused quantity left in its field, and the title of an order outside draft; keep a 400 replacement showing the draft.

## 3. Green

- [x] 3.1 Implement API and example sources, schemas, query keys and mutation orchestration to pass the data tests.
- [x] 3.2 Enable the eligible seller action, add the seller route and editor, and pass the interaction tests.
- [x] 3.3 Complete the visible design using DistriLux tokens and shared components; pass the Playwright test.

- [x] 3.4 Discard order reads that answer after a confirmed replacement and use sample orders only when both source settings are `example`.

- [x] 3.5 Name server refusals, read the order or record again when the server says so, show only reads made since the page opened, follow the server's over-limit figure, keep sample drafts for the tab and keep keyboard focus after a change or removal.
- [x] 3.6 Hide denied drafts immediately and require a confirmed read after an unconfirmed replacement.
- [x] 3.7 Show `Pedido não encontrado.` without retry for invalid ids and 400 reads, return quantity fields to the confirmed draft after a failed replacement, and title non-draft orders `Pedido`.

## 4. Refactor

- [x] 4.1 Simplify duplicated line handling and state messages without changing behavior; rerun affected tests.
- [x] 4.2 Review phone and desktop layouts in light and dark themes using citi-distrilux-design and axe.
- [x] 4.3 Reuse the 403/404 classification and rerun the order-flow and error tests.

## 5. Consolidation

- [x] 5.1 Run format:check, verify, test:coverage, build, test:e2e and strict OpenSpec validation; record real output.
- [x] 5.2 Write the change summary and evaluate an ADR; record Gate 2 independent review and fixes.
- [x] 5.3 Update `.env.example` and README with `VITE_ORDERS_SOURCE` and coordinated seller customer-source behavior; verify the examples and docs against the env tests.
- [x] 5.4 Prepare the PR body and research plan without opening or sending it; leave archive for separate authorization.
- [x] 5.5 Rerun the verification gates for replacement recovery and record the review evidence.
- [x] 5.6 Rerun the verification gates for the manager review corrections and record the evidence.
