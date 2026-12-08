## 1. SDD

- [x] 1.1 Specify recent reads, overdue badges, session isolation, existing search history and deterministic samples in the customer-lookup delta.
- [x] 1.2 Confirm Antonio reviewed the high-risk prompt and obtain approval to start Red.

## 2. Red

- [x] 2.1 Write Vitest and Testing Library tests for T01–T06 and T10 covering the authorized recent request, order and badge, role differences, one-character input, loading, empty and error states, retry, return navigation and session isolation. Use MSW for HTTP and adapt existing fixtures without weakening assertions.
- [x] 2.2 Write tests for T07–T09 covering strict list responses, the independent record response, endpoint path and signal, recent query key and retry policy, and deterministic examples without HTTP.
- [x] 2.3 Add the Playwright and axe cases for T11 at 390 and 1280 pixels in both themes. Update the next-user history scenario to check the exact manager list and empty search.
- [x] 2.4 Run the smallest relevant test commands and capture intended failures.
- [x] 2.5 Obtain approval for Green.

## 3. Green

- [x] 3.1 Add list item and recent response validation, the injected endpoint, lookup sources and the recent query using the existing read retry policy.
- [x] 3.2 Show the recent section for empty trimmed input, use the shared customer cards and status chips, and preserve the one-character hint and text-search navigation.
- [x] 3.3 Rerun the Red tests and capture passing output.
- [x] 3.4 Obtain approval for Refactor.

## 4. Refactor

- [x] 4.1 Review the new schema, query and rendering for duplication or unnecessary complexity. Keep observable behavior unchanged and rerun the relevant tests.
- [x] 4.2 Review the interface with citi-distrilux-design in both color schemes at both widths. Capture screenshots and verify keyboard interaction, overflow and axe results.

## 5. Consolidation

- [x] 5.1 Compare the response shapes, access rules and bounds with the backend OpenAPI; record backend PR [#56](https://github.com/citi-onboarding/pta-back_Equipe-Antonio/pull/56) as open and dependent before merging this web change.
- [x] 5.2 Run the verification gates in scope, including formatting, typecheck, lint, test coverage, strict OpenSpec validation, build and Playwright. Record actual output.
- [x] 5.3 Write and index the change summary with test evidence and cache trade-offs.
- [x] 5.4 Obtain explicit approval to archive the change.
- [ ] 5.5 Commit with `[task:S3-14]`, obtain an independent gate 2 verdict and prepare the PR to `develop` with both verdicts, the backend PR link, the plan, screenshots and command results.
