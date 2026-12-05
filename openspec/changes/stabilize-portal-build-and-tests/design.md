## Context

See proposal.md, Why. Current state:

- `src/shared/lib/env/env.ts` parses `import.meta.env` with `parseEnvironment` (`schema.ts`) when the portal loads. `vite.config.ts` is a plain object, and `vite build` embeds whatever values Vite resolves.
- Vite resolves the public values with `loadEnv` (Vite 8.3.8, `dist/node/chunks/node.js`): `.env` files first, then any `VITE_*` variable already set in the process. Every plugin's `configResolved` hook receives the result as `config.env` (same file, the hook call in `resolveConfig`).
- Vitest reads the same `vite.config.ts`, with `command: "serve"`. Today it uses its default number of workers: logical cores minus one, which is 15 on a 16-core machine and 3 on the CI runner. Each test has a 5 s limit, and each Testing Library `findBy*`/`waitFor` waits at most 1 s.
- `src/app/router.test.tsx` has two "denied page sends no request" tests, for the overdue customers page and the history load report. Each waits 50 ms with `setTimeout` before asserting that no request was recorded.
- `e2e/sales-dashboard.spec.ts` calls `focus()` on the week tab, the seller filter and an overdue customer before using the keyboard.

## Measurements behind the stability choice

Measured on 2026-12-05 on a 16-logical-core Windows machine with 7.4 GB of RAM, at base `0abfcc4`, running `vitest run --coverage`. Logs are kept with the task evidence outside the repository.

- **Machine idle:** today's configuration failed 3 tests of 1123. One hit the 5 s test limit; two hit the 1 s `findBy` limit.
- **CPU load.** Every run kept one CPU-bound loop per logical core running throughout. Two load protocols were used:
  - first, 16 separate Node processes (first three rows);
  - then, after the system stopped the series, a single Node process with 16 busy threads (last row), which also logs the free memory every 10 s. It holds the CPU at 100 %, read from `Win32_PerfFormattedData_PerfOS_Processor`.

  | Configuration                                         | Load           | Result                                                              |
  | ----------------------------------------------------- | -------------- | ------------------------------------------------------------------- |
  | today's (15 workers, 5 s test limit, 1 s query limit) | 16 processes   | 86 and 60 failures in two runs                                      |
  | 4 fixed workers, today's limits                       | 16 processes   | 6 failures: 3 test limits, 2 query limits, 1 race in a test (below) |
  | 15 workers, 20 s test limit, 5 s query limit          | 16 processes   | 1 failure: one test hit the 20 s limit                              |
  | **4 fixed workers, 20 s test limit, 5 s query limit** | **16 threads** | **0 failures, 1123 passed, 414 s; at least 462 MB of memory free**  |

- **The interruption.** The system stopped the series for low memory at the start of the second 4-worker run, right after the second run with today's configuration. It happened while the session was idle. No run logged a memory error. Free memory was measured only in the last row.
- **Overload.** With 32 load processes (twice the cores), workers failed to start (`Failed to start forks worker`). That is overload, not a busy CPU, so it is not the target.
- **What the proof runs must show.** The rows use two protocols, so the final choice is proved again with the protocol of the last row: three runs in a row, recording load, free memory and test durations.
- **The first proof series, with a 20 s limit.** It was not complete:
  - run 1 took 950 s, against 414 s before, with 391 to 965 MB free during the run, and had 2 failures:
    - the 51-line order editor test took 21.4 s and hit the 20 s limit; the next slowest test passed in 9.6 s;
    - a race in `providers.test.tsx` (Decision 4);
  - run 2 was stopped after the machine suspended and memory ran low, and run 3 did not run.

  The task owner then set the limit to 30 s, and the three runs are repeated with it.

## Decisions

1. **Validate the public variables in a Vite plugin, at `configResolved`, only for `build`.**
   - The plugin passes `config.env`, the exact values Vite embeds, to the existing `parseEnvironment`. Unknown keys such as `MODE` are stripped by the schema.
   - When a value is invalid, the hook throws the schema's error (`Invalid environment variables`, the message, and `→ at <VARIABLE>`), so `vite build` stops before writing a bundle.
   - The plugin lives in `vite.config.ts` and imports `./src/shared/lib/env/schema.ts`, which depends only on Zod. The `.ts` extension is what Vite's native config loader needs, so `tsconfig.json` allows it (`allowImportingTsExtensions`, with `noEmit` already set).
   - With `command: "serve"` (dev server, preview, Vitest) the plugin does nothing; the page-load check stays as it is.
   - _Rejected:_
     - calling `loadEnv` again inside the config: a second reading could drift from what Vite embeds;
     - a separate script before `vite build`: Vercel, Docker and Playwright all run `pnpm build`, which a plugin covers without new commands;
     - validating on `serve` too: it would change what the Vitest run and the specified page-load behaviour see, which is out of scope.
2. **The limit message says what to type.** The interval's `.max(1440)` gets the message `Use a positive whole number of minutes, up to 1440 (one day).`. This is the task owner's decision, so the card's example (`3600`) fails with that sentence. The accepted values do not change.
3. **Stability uses both levers, fixed workers and longer limits.**
   - `maxWorkers: 4`. Under load, fewer workers left far fewer failures than today's 15 (6 against 86 and 60), because the workers also compete with each other for the CPU. Four workers also bound the memory the suite can take on a 7.4 GB machine. That is an expectation, not a measurement: memory was only measured with four workers. The CI runner (4 vCPU, public repository) moves from 3 to 4 workers, and its duration is reported after the change.
   - `testTimeout: 30_000`, the task owner's decision after the first proof series. On a loaded machine, correct tests take several times longer. The heaviest test, the 51-line order editor case, shows it:
     - it already hit the 5 s limit on an idle machine (reported at 6.3 s, cleanup included);
     - it hit a 20 s limit under load with 15 workers (reported at 20.7 s);
     - with 4 workers under load, it passed within 20 s in one run and took 21.4 s in another, a run more than twice as slow overall, with as little as 391 MB free.

     The proof runs record each test duration to show the margin.

   - Testing Library `asyncUtilTimeout: 5_000`, set once in `src/shared/testing/setup.ts`. Between a quarter and a third of the failures under load (18 of 69, 16 of 47 and 2 of 6 classified failures) were Testing Library waits of 1 s (`findBy*`, `waitFor`), which `testTimeout` does not govern.
   - _Rejected:_
     - workers alone, which left 6 failures;
     - limits alone, which still had a failure with 15 workers;
     - retries, which hide failures.
   - The limits only make a failing test take longer to report. They do not change what a passing test proves.
   - Tests that set their own, shorter limit keep it:
     - per test: `session-sign-out.test.tsx` (15 s) and `create-client.test.ts` (1 s);
     - per wait: `{ timeout: 2_000 … 4_000 }` in `session-boundary`, `providers`, `document-triage-page`, `session-sign-out` and `order-list`.

     If one of them fails in the proof runs, the work stops and the task owner decides whether to raise it.
4. **A test that fails under load because of its own race is fixed in the test.** This is the task owner's decision. The test waits for the behaviour it depends on, not for time. Known cases:
   - `order-list.test.tsx`, "filters a seller's orders by customer from search":
     - under load it clicked a suggestion while only the partial search `Su` had been made, then failed asserting at once that `Suape` was searched;
     - it could not be reproduced on demand, so the exact cause is not proven;
     - it now waits for the `Suape` search before choosing, so a missing full search still fails the test;
   - `providers.test.tsx`, "clears a rejected token on sign-in and shows the form", found in the first proof run:
     - it read the form at once after the token was cleared, while the screen could still show the loading state;
     - it now waits for the form.

   Any other race found during the proof runs is handled the same way and listed in the pull request.

5. **The router tests assert that the denied page's data was never requested, without waiting.**
   - When the denial heading is found, React has committed the page. A page that requests data creates its query when it mounts, so the absence of that query in the test's query client, together with no recorded request, proves the page never asked for it.
   - The proof is a temporary mutation: render the page behind the denial. The new assertion must then fail without any wait.
6. **The S1-17 browser test reaches each control with the keyboard.**
   - It uses Tab or Shift+Tab from the control used just before, and asserts `toBeFocused()` before acting.
   - The proof is a temporary mutation: take the selected tab out of the tab order (`tabIndex={-1}`). The `focus()` version still passes, but the keyboard version must fail.

## Risks / Trade-offs

- **[A local `.env` with an invalid value now breaks `pnpm build`]** → this is the intended effect. The error names the variable. `pnpm dev` keeps working and shows the page-load error.
- **[A deployment that builds today with an invalid value stops deploying]** → such a deployment already shows a blank portal, because the same values fail at page load. The previous deployment keeps serving until the variable is fixed.
- **[Fixed workers make an idle local run slower on a large machine]** → the idle duration of `pnpm test:coverage` is measured before and after and reported. A suite that passes on a busy machine comes first.
- **[Open pull request #33 (S2-16) adds a third 50 ms wait to `router.test.tsx` and a variable to the schema]** → whichever merges second converts that wait to the new assertion. The build check covers the new variable automatically, because it reads `envSchema`.
- **[A load protocol differs from someone else's "busy CPU"]** → the protocol is written down (one busy thread per logical core, alive during every run) and can be repeated.

## ADR evaluation

- **No new ADR.** The build check closes a gap that ADR-0004 (`docs/adr/0004-erp-sync-interval-in-the-portal-build.md`) records as a negative consequence: "An empty or invalid value fails … when the portal loads, not during the build".
- **Where it is recorded.** The change doc lists ADR-0004 in `related_adrs`.
- **Why the Vitest settings need no ADR.** They are local and reversible test configuration.

## Migration Plan

Not applicable: no runtime change for valid configurations. Rollback is a revert.
