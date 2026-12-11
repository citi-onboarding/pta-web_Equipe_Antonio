## 1. SDD

- [ ] 1.1 Confirm API shapes against OpenAPI and frontend schemas.
- [ ] 1.2 Validate the change and its test plan.

## 2. Red

- [ ] 2.1 Add two-role Playwright coverage with mutation counts.
- [ ] 2.2 Add offline mutation tests for order creation, customer contact, and item replacement.
- [ ] 2.3 Add finance inconsistency, queue recovery, and Playwright env coverage.
- [ ] 2.4 Confirm each expected failure is caused by its named finding.

## 3. Green

- [ ] 3.1 Fix each confirmed finding in its own change and branch.

## 4. Refactor

- [ ] 4.1 Review test clarity and isolate shared helpers where appropriate.
- [ ] 4.2 Review user-visible behavior in light and dark schemes if UI code changes.

## 5. Consolidation

- [ ] 5.1 Run applicable tests, typecheck, lint, formatting, and strict OpenSpec validation.
- [ ] 5.2 Record change summaries and ADR decisions, then prepare stacked pull requests.
