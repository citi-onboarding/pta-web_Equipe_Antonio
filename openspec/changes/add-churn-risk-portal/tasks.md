## 1. SDD

- [x] 1.1 Confirm the S3-01 contract, repository conventions, and one-to-one mapping from each churn-risk scenario to a planned automated test.
- [x] 1.2 Obtain an independent Portão 1 review of the task prompt and OpenSpec artifacts.

## 2. Red

- [x] 2.1 Write failing tests for the environment switch and contract-sensitive page behavior; extend them to cover API list and contact schemas, paths and protected requests.
- [x] 2.2 Write failing tests for manager and seller route behavior; extend them to cover filters, counts, provenance, empty/error/retry states and contact success/failure.
- [x] 2.3 Write Playwright and axe coverage for keyboard access, role visibility, and narrow and wide layouts.

## 3. Green

- [x] 3.1 Implement `churn-risk` types, API adapters, example source, query options, and app source selection until the boundary tests pass.
- [x] 3.2 Implement the page and components until role, filter, provenance, contact, and state tests pass.
- [x] 3.3 Implement the user-visible E2E scenarios and confirm they pass.

## 4. Refactor

- [x] 4.1 Simplify the feature without changing behavior; rerun the focused tests.
- [x] 4.2 Review the interface with `citi-distrilux-design` in light and dark themes at 390 px and 1280 px, including keyboard and screen-reader semantics.

## 5. Consolidation

- [x] 5.1 Run installation, formatting, lint, typecheck, unit tests, coverage, strict OpenSpec validation, E2E, and build; record exact outputs.
- [x] 5.2 Write the change summary, evaluate ADR need, and obtain an independent Portão 2 review of the diff and evidence.
- [x] 5.3 Prepare the PR body with the plan and evidence; do not publish it without the task owner's request.
