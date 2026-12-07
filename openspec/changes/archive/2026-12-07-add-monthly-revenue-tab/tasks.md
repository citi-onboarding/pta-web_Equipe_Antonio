Execute Red, Green, and Refactor in order for each slice (A, then B, then C). Obtain the explicit phase confirmation and record the command and output at each checkpoint.

## 1. SDD

- [x] 1.1 Record the S2-28 contract, chart interaction, role and session behavior, sample rules, and testable scenarios in the monthly dashboard change.
- [x] 1.2 Validate `add-monthly-revenue-tab` with strict OpenSpec validation.

## 2. Red

- [x] 2.1 Slice A: test response schemas, exact relative requests, source isolation, query keys and retry policy, deterministic Recife samples, and civil month formatting (T11 schemas, T15).
- [x] 2.2 Slice B: test chart, tab and request activation, accessible data representation, pending notice, series states, API refusal, and sample labeling (T01–T04 chart, T08–T09, T09b series, T11 series, T14 series).
- [x] 2.3 Slice C: test month selection, authoritative totals and breakdowns, detail errors and stale selections, sample detail, session invalidation, and the Playwright accessibility and viewport scenarios (T04 seller, T05–T07, T09b detail, T10–T13, T14 detail, T16–T17).
- [x] 2.4 Run the narrowest tests in each slice and record the expected assertion failures. Record existing behavior guards separately (T18).

## 3. Green

- [x] 3.1 Slice A: add schemas, API functions, source methods, sample values, query options, and the civil month formatter.
- [x] 3.2 Slice B: render the monthly tab, chart, pending notice and isolated series states.
- [x] 3.3 Slice C: add accessible selection and isolated detail loading, errors, breakdowns, and announcements.
- [x] 3.4 Rerun the narrow tests for each slice and record the result.

## 4. Refactor

- [x] 4.1 Slice A: use direct imports and assertions for the established contract and rerun the same narrow tests.
- [x] 4.2 Slice B: isolate the chart scale and its accessible table. Rerun the same narrow tests.
- [x] 4.3 Slice C: share the month-selection guard and name the breakdown bar width. Rerun the same narrow tests.

## 5. Consolidation

- [x] 5.1 Verify the monthly UI with the DistriLux design skill in light and dark at 390 and 1280 px. Run Playwright and axe and inspect and save the four screenshots (T17).
- [x] 5.2 Run the locked install, formatting, verification (including lint, typecheck and strict OpenSpec validation), coverage, unit and e2e tests, and build. Record results and regression evidence (T18).
- [x] 5.3 Write and index the change summary, evaluate the need for an ADR, and record the single independent review and its evidence.

After consolidation, obtain explicit archive confirmation immediately before archiving. Prepare the PR body with scope, test and TDD evidence, screenshots, review, and rollout. Commit, push, and open the PR only at their respective checkpoints.

## TDD evidence

### Slice A — Red

```sh
pnpm test --pool threads --maxWorkers 2 src/features/sales-dashboard/__tests__/monthly-revenue.test.ts src/shared/lib/civil-date.test.ts -t 'monthly revenue|formatYearMonth'
```

```text
AssertionError: expected undefined to deeply equal { currentMonth: '2025-03', …(4) }
AssertionError: The detail query supplies options
AssertionError: expected [ undefined, undefined, …(10) ] to deeply equal [ 'jan/2026', 'fev/2026', …(10) ]

Test Files  2 failed (2)
     Tests  36 failed | 8 skipped (44)
```

Vitest 4.1.12 exited with code 1. Both files loaded and all 36 selected tests reached assertions. The failures show the monthly contract, source methods, query options and date formatter are absent.

### Slice A — Green

```sh
pnpm test --pool threads --maxWorkers 2 src/features/sales-dashboard/__tests__/monthly-revenue.test.ts src/shared/lib/civil-date.test.ts -t 'monthly revenue|formatYearMonth'
```

```text
Test Files  2 passed (2)
     Tests  36 passed | 8 skipped (44)
```

`pnpm typecheck` exited with code 0. The dashboard and civil-date regression run also passed.

```sh
pnpm test --pool threads --maxWorkers 2 src/features/sales-dashboard/__tests__ src/shared/lib/civil-date.test.ts
```

```text
Test Files  7 passed (7)
     Tests  77 passed (77)
```

### Slice A — Refactor

```sh
pnpm test --pool threads --maxWorkers 2 src/features/sales-dashboard/__tests__/monthly-revenue.test.ts src/shared/lib/civil-date.test.ts -t 'monthly revenue|formatYearMonth'
```

```text
Test Files  2 passed (2)
     Tests  36 passed | 8 skipped (44)
```

`pnpm typecheck` exited with code 0.

The dashboard and civil-date regression command from Green exited with code 0.

```text
Test Files  7 passed (7)
     Tests  77 passed (77)
```

### Slice B — Red

```sh
pnpm test --pool threads --maxWorkers 2 src/app/routes/dashboard-page.test.tsx -t 'DashboardPage monthly series'
```

```text
TestingLibraryElementError: Unable to find an accessible element with the role "tab" and name "Evolução mensal"

Test Files  1 failed (1)
     Tests  17 failed | 27 skipped (44)
```

Vitest 4.1.12 exited with code 1. The 17 cases reached the dashboard and could not open the monthly tab. `pnpm typecheck` exited with code 0.

### Slice B — Green

```sh
pnpm test --pool threads --maxWorkers 2 src/app/routes/dashboard-page.test.tsx -t 'DashboardPage monthly series'
```

```text
Test Files  1 passed (1)
     Tests  17 passed | 27 skipped (44)
```

The accessibility matchers accept the nonbreaking space from Brazilian currency formatting. A covered zero is also labeled visually in its month control.

```sh
pnpm test --pool threads --maxWorkers 2 tests/architecture/literal-colors.test.ts tests/architecture/distrilux-token-usage.test.ts
```

```text
Test Files  2 passed (2)
     Tests  42 passed (42)
```

`pnpm typecheck` exited with code 0. The panel, feature, and civil-date regression run also passed.

```sh
pnpm test --pool threads --maxWorkers 2 src/app/routes/dashboard-page.test.tsx src/features/sales-dashboard/__tests__ src/shared/lib/civil-date.test.ts
```

```text
Test Files  8 passed (8)
     Tests  121 passed (121)
```

### Slice B — Refactor

```sh
pnpm test --pool threads --maxWorkers 2 src/app/routes/dashboard-page.test.tsx -t 'DashboardPage monthly series'
```

```text
Test Files  1 passed (1)
     Tests  17 passed | 27 skipped (44)
```

`pnpm typecheck` exited with code 0. The same regression command as Green completed with 121 passing tests.

### Slice C — Red

```sh
pnpm test --pool threads --maxWorkers 2 src/app/routes/dashboard-page.test.tsx src/app/router.test.tsx -t 'DashboardPage monthly detail|rejected monthly detail session'
```

```text
Error: expect(element).toHaveFocus()
TestingLibraryElementError: Unable to find role="heading" and name `/^fev\\/2026:/`
TestingLibraryElementError: Unable to find role="heading" and name "Entrar no portal"

Test Files  2 failed (2)
     Tests  13 failed | 1 passed | 144 skipped (158)
```

Vitest 4.1.12 exited with code 1. Selection, detail rendering, and session rejection from a detail request reached their expected failing assertions. The series error already kept the raw body out of the page and console in slice B, so that guard passed. `pnpm typecheck` exited with code 0.

```sh
pnpm test:e2e e2e/sales-dashboard.spec.ts --grep 'monthly dashboard'
```

```text
Running 5 tests using 1 worker
Error: expect(received).toBe(expected) // Object.is equality
Expected: false
Received: true
Error: expect(locator).toBeFocused() failed
Error: expect(locator).toBeVisible() failed
5 failed
```

Chromium reached the dashboard. The document overflowed at 390 px, Home did not move focus at 1280 px, and the finance detail did not open. The browser checks the current month's initial horizontal positioning after bringing the chart into the page viewport vertically. Playwright ran with access to the local preview server after the sandbox denied its loopback connection.

### Slice C — Green

```sh
pnpm test --pool threads --maxWorkers 2 src/app/routes/dashboard-page.test.tsx src/app/router.test.tsx -t 'DashboardPage monthly detail|rejected monthly detail session'
```

```text
Test Files  2 passed (2)
     Tests  14 passed | 144 skipped (158)
```

```sh
pnpm test --pool threads --maxWorkers 2 src/app/routes/dashboard-page.test.tsx src/app/router.test.tsx src/features/sales-dashboard/__tests__ src/shared/lib/civil-date.test.ts tests/architecture/literal-colors.test.ts tests/architecture/distrilux-token-usage.test.ts
```

```text
Test Files  11 passed (11)
     Tests  277 passed (277)
```

```sh
pnpm test:e2e e2e/sales-dashboard.spec.ts --grep 'monthly dashboard'
```

```text
Running 5 tests using 1 worker
5 passed (19.1s)
```

At 390 px, a browser measurement found that the table expanded to 422 px despite the visually hidden utility. Applying that utility to the table's wrapper resolved the page overflow. The month labels now match the visible text for WCAG 2.5.3, and the inset focus outline stays within the chart scroller. The four viewport and theme tests passed axe and generated screenshots. Typecheck and scoped lint passed. Vite emitted a nonblocking chunk size warning during the browser preview build.

### Slice C — Refactor

```sh
pnpm test --pool threads --maxWorkers 2 src/app/routes/dashboard-page.test.tsx src/app/router.test.tsx -t 'DashboardPage monthly detail|rejected monthly detail session'
pnpm test:e2e e2e/sales-dashboard.spec.ts --grep 'monthly dashboard'
```

```text
Test Files  2 passed (2)
     Tests  14 passed | 144 skipped (158)

Running 5 tests using 1 worker
5 passed (19.3s)
```

### Independent review corrections — Red

```sh
pnpm test --pool threads --maxWorkers 2 src/features/sales-dashboard/__tests__/monthly-revenue.test.ts src/app/routes/dashboard-page.test.tsx -t 'missing first month|internal calendar gap|distinguishes missing coverage'
```

```text
AssertionError: expected true to be false // Object.is equality
TestingLibraryElementError: Unable to find role="alert"

Test Files  2 failed (2)
     Tests  4 failed | 1 passed | 91 skipped (96)
```

The schema accepted both incomplete series and the dashboard displayed them. The uncovered-month test passed with its new visible-label assertion. The revised OpenSpec passed strict validation.

### Independent review corrections — Green

The same Vitest command exited with code 0 after the validator began checking every month against its position in the series.

```text
Test Files  2 passed (2)
     Tests  5 passed | 91 skipped (96)
```

The initial attempt hit a Vitest startup timeout before any test ran. The isolated rerun used the same command with access outside the sandbox. Typecheck and strict OpenSpec validation exited with code 0.

### Independent review corrections — Refactor

The same five scenarios ran after moving the series start and calendar offset to the shared feature module.

```text
Test Files  2 passed (2)
     Tests  5 passed | 91 skipped (96)
```
