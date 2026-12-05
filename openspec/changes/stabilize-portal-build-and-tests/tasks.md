## 1. SDD

- [x] 1.1 Write proposal.md and design.md, and set `skip_specs: true`, because no spec-level behaviour changes.
- [x] 1.2 Record the measurements behind the stability choice and the CPU load protocol, which is one busy thread per logical core, alive through every run.
- [x] 1.3 Run `pnpm exec openspec validate stabilize-portal-build-and-tests --strict` and pass Gate 1, an independent review of the plan. Valid; Gate 1 failed in round 1 (two blockers, both fixed) and passed in the check.

## 2. Red: the developer writes the tests first

- [x] 2.1 The developer writes build tests that resolve the real `vite.config.ts` through Vite's `resolveConfig`:
  - build with `VITE_ERP_SYNC_INTERVAL_MINUTES=3600` fails, naming the variable and the minutes message;
  - build with `VITE_SALES_DASHBOARD_SOURCE=real` fails, naming the variable;
  - build with valid values for every schema variable succeeds;
  - serve with an invalid value does not fail.

  Run them and record the failures against today's configuration.

- [x] 2.2 The developer writes schema tests that `3600` and `1441` fail with `Use a positive whole number of minutes, up to 1440 (one day).`. Run them and record the failure.
- [x] 2.3 The developer replaces the 50 ms wait in the two router tests with an assertion that the denied page's data was never requested. Then:
  - run them against a temporary mutation that renders the page behind the denial, record the failure, and restore the file;
  - run them against today's code; they pass.
- [x] 2.4 The developer changes `e2e/sales-dashboard.spec.ts` to reach the week tab, the seller filter and the overdue customer by Tab or Shift+Tab, asserting focus. Then:
  - run it against a temporary mutation that takes the selected tab out of the tab order, record the failure, and restore the file;
  - show the `focus()` version passing against the same mutation.
- [x] 2.5 Fix the race in `order-list.test.tsx` ("filters a seller's orders by customer from search"), so the test waits for the `Suape` search before choosing the suggestion. Reproduce the race before the fix when it can be forced deterministically, for example by holding the full-term search response; otherwise cite the failure recorded under load.
- [x] 2.6 Fix the race found in the first proof run (Decision 4): `providers.test.tsx`, "clears a rejected token on sign-in and shows the form", waits for the form instead of reading it at once.

## 3. Green

- [x] 3.1 Add the `configResolved` build check to `vite.config.ts`, reusing `parseEnvironment`, and run the build tests.
- [x] 3.2 Give `.max(1440)` its message in `src/shared/lib/env/schema.ts` and run the environment tests.
- [x] 3.3 Set `maxWorkers: 4` and `testTimeout: 30_000` (the task owner's decision after the first proof series) in the Vitest configuration and `asyncUtilTimeout: 5_000` in `src/shared/testing/setup.ts`. Then run `pnpm test:coverage` three times in a row under the CPU load protocol, recording:
  - load alive in each run;
  - the slowest test durations;
  - memory free.
- [x] 3.4 Run `VITE_ERP_SYNC_INTERVAL_MINUTES=3600 pnpm build` and record the failure and its message. Then run `pnpm build` with valid values and record that it succeeds.

## 4. Refactor

- [x] 4.1 Review the tests and configuration for clarity without changing behaviour, and keep every test green.

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`, and record each result. Also report the idle duration of `pnpm test:coverage` before and after.
- [x] 5.2 Write `docs/changes/stabilize-portal-build-and-tests.md` from `docs/templates/change.md` and add its row to `docs/changes/README.md`.
- [ ] 5.3 Pass Gate 2, an independent review of the diff, and prepare the pull request with the research plan.

No interface review in light and dark schemes: the change has no user-visible part.
