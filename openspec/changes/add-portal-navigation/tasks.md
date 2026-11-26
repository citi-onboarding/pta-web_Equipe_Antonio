## 1. SDD

- [x] 1.1 Review the portal navigation spec and design against S1-02 during pairing with Bruno. The task owner confirmed this review.
- [x] 1.2 Run strict OpenSpec validation and confirm the planned first test before starting Red.

## 2. Red

- [x] 2.1 Write and run Vitest and Testing Library tests for the header, role menus, landing pages, destination titles, shared orders address, and Portuguese 404.
- [x] 2.2 Add browser coverage for navigation and the drawer at 390 px and run the applicable Playwright and axe checks.
- [x] 2.3 Record the expected failing assertions for each implemented scenario before writing production code.

## 3. Green

- [x] 3.1 After confirmation, add the navigation definition, shared layout, and ten nested routes.
- [x] 3.2 Add the mobile drawer, translate the existing not-found page, and rerun the scenario tests.
- [x] 3.3 Record the passing test output.

## 4. Refactor

- [x] 4.1 After confirmation, review the implementation for duplication and keep the behavior covered by the same tests.
- [x] 4.2 Rerun the relevant tests and record the output.

## 5. Consolidation

- [x] 5.1 Run formatting, typecheck, lint, test coverage, the build, strict OpenSpec validation, and browser tests required by the repository.
- [x] 5.2 Complete the change summary and evaluate whether an architectural decision record is needed.
- [x] 5.3 Prepare PR #1 against `develop` with the test evidence for Bruno's review.

## 6. Bruno's review follow-up

- [x] 6.1 Specify dismissal when the viewport reaches desktop width and document the existing preview persistence scenario.
- [x] 6.2 Add a Playwright regression test for widening the viewport while the drawer is open. Record its failure with the original implementation.
- [x] 6.3 Close the modal drawer when the desktop media query matches, and verify that the desktop menu accepts input.
- [x] 6.4 Add a dedicated development Playwright project and verify that selecting Gerente opens Painel and survives a reload.
- [x] 6.5 Rerun the required verification gates and record the results for PR #1.

## 7. Antonio's review follow-up

- [x] 7.1 Specify backdrop dismissal, independent preview tabs, and the no-access page.
- [x] 7.2 Record failing tests for backdrop dismissal and restricted addresses. Record passing characterization tests for interior clicks and an independent preview tab.
- [x] 7.3 Close the drawer on backdrop clicks and preserve interior interactions.
- [x] 7.4 Keep each preview profile in its tab session and verify a new tab starts as a seller.
- [x] 7.5 Reuse the navigation map to show the no-access page for restricted destinations.
- [x] 7.6 Run the verification gates and record the results in the change summary and PR draft.

## 8. Seller access to Clientes em risco

- [x] 8.1 Specify the confirmed seller access and validate the OpenSpec change.
- [x] 8.2 Update router and browser tests for the fourth seller menu link and direct access. Record the failing router assertions.
- [x] 8.3 Grant sellers access through the existing role matrix and rerun the router tests.
- [x] 8.4 Review the route and role matrix for duplication.
- [x] 8.5 Run the quality gates and record the results in the change summary.

## 9. Dark-theme contrast on the not-found page

- [x] 9.1 Specify legible not-found content in both color schemes and validate the OpenSpec change.
- [x] 9.2 Add a dark-scheme axe check to the not-found browser test and record the failing contrast result.
- [x] 9.3 Apply the access-denied link colors to the not-found page and rerun the browser tests.
- [x] 9.4 Run the quality gates and record the results in the change summary.
