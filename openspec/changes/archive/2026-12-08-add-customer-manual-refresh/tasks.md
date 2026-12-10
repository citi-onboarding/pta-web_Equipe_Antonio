## 1. SDD

- [x] 1.1 Check the back-end `openapi.json` against the contract in the proposal
- [x] 1.2 Write proposal, delta specification, design and tasks

## 2. Red

- [x] 2.1 Write tests for the record schemas and the sample source (T11, T12) and see them fail
- [x] 2.2 Write tests for the refresh request, path encoding and 45 s timeout (T09) and see them fail
- [x] 2.3 Write screen tests for success, roles, failures, wait, concurrency and unusable answers (T01–T08, T10, T14) and see them fail
- [x] 2.4 Write the Playwright and axe test, and add the new tab stop to the existing keyboard test (T13)

## 3. Green

- [x] 3.1 Add `dataAsOf`, the refresh answer and the problem schemas; add the field to every record fixture
- [x] 3.2 Add the refresh request and `refreshCustomer` to both sources
- [x] 3.3 Add the refresh mutation with its per-code guard and cache handling
- [x] 3.4 Add the data-time line, the `Atualizar` button and the status region, and wire them in the record page

## 4. Refactor

- [x] 4.1 Simplify with all tests green

## 5. Consolidation

- [x] 5.1 Review the interface with `citi-distrilux-design` in light and dark, phone and desktop, with screenshots
- [x] 5.2 Run `format:check`, `verify` (lint, typecheck, tests), `test:coverage`, `build`, `test:e2e` and `openspec validate --strict`
- [x] 5.3 Write `docs/changes/add-customer-manual-refresh.md`
- [x] 5.4 Archive the change after explicit confirmation
