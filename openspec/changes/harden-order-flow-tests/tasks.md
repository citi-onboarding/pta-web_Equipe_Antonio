## 1. SDD

- [x] 1.1 Confirm API shapes against OpenAPI and frontend schemas.
- [x] 1.2 Validate the change and its test plan.
- [x] 1.3 Add orders, churn-risk, and portal-delivery delta requirements for behavior and test-server configuration.

## 2. Red

- [x] 2.1 Add two-role Playwright coverage with mutation counts.
- [x] 2.2 Add offline mutation tests for order creation, customer contact, and item replacement.
- [x] 2.3 Add finance inconsistency, queue recovery, and Playwright env coverage.
- [x] 2.4 Confirm each regression test fails for its named finding before applying its fix.

## 3. Green

- [x] 3.1 Fix each confirmed finding in the single consolidated branch and PR.

## 4. Refactor

- [x] 4.1 Review test clarity and isolate shared helpers where appropriate.
- [x] 4.2 Review user-visible behavior in light and dark schemes if UI code changes.

## 5. Consolidation

- [x] 5.1 Run applicable tests, typecheck, lint, formatting, and strict OpenSpec validation.
- [x] 5.2 Record change summaries and ADR decisions, then prepare one pull request with the Gate 1 and Gate 2 records.
