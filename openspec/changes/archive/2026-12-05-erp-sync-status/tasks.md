## 1. SDD

- [x] 1.1 Verify the S1-02 baseline, S1-05 OpenAPI contract, and S1-04 session integration path.
- [x] 1.2 Write the proposal, design, and delta scenarios T01–T10.
- [x] 1.3 Validate the change with strict OpenSpec validation.

## 2. Red

- [x] 2.1 After confirmation, write failing Vitest cases for date formatting, the freshness boundary, and Zod-validated HTTP responses (T03, T04, T07, T10).
- [x] 2.2 Write failing Vitest and Testing Library cases with MSW for the authorized header, pending and error states, polling visibility transitions, session rejection, and recovery (T01, T02, T05, T06, T09, T10).
- [x] 2.3 Write Playwright and axe coverage for the authenticated header, responsive navigation, and warning contrast (T01, T08).
- [x] 2.4 Run the targeted tests and capture failing assertions as Red evidence.

Vitest Red output excerpt (`pnpm test src/app/layouts/erp-sync-status.test.tsx`):

```text
TestingLibraryElementError: Unable to find an element with the text: Atualizado em 24/11 às 10h40.
Tests  20 failed | 1 passed (21)
```

Playwright Red output excerpt (recorded with the former `e2e/erp-sync-status.dev.spec.ts` file and `chromium-dev-preview` project; both were replaced in section 6, so rerun it with `pnpm test:e2e e2e/erp-sync-status.spec.ts`):

```text
Error: expect(locator).toBeVisible() failed
Locator: getByRole('banner').getByRole('status').filter({ hasText: 'Dados do ERP de 24/11 às 10h05' })
Error: element(s) not found
2 failed
```

## 3. Green

- [x] 3.1 After confirmation, implement boundary validation, API request, and the shared date formatter.
- [x] 3.2 Implement the status query, alert threshold, badge states, and header composition with an injected confirmed-session client.
- [x] 3.3 Run the same targeted tests and capture passing output as Green evidence.

Vitest Green output (`pnpm test src/app/layouts/erp-sync-status.test.tsx --pool threads --maxWorkers 1 --reporter dot`):

```text
Test Files  1 passed (1)
     Tests  21 passed (21)
```

Playwright Green output (recorded with the former `e2e/erp-sync-status.dev.spec.ts` file and `chromium-dev-preview` project; both were replaced in section 6, so rerun it with `pnpm test:e2e e2e/erp-sync-status.spec.ts`):

```text
2 passed (19.8s)
```

The date and router regression run passed 36 tests. The live session check remains in Consolidation because S1-04 is still on its topic branch.

## 4. Refactor

- [x] 4.1 After confirmation, review query ownership, timer cleanup, cache isolation, and the scope of the theme mapping. Run targeted tests and capture Refactor evidence.
- [x] 4.2 Review the header using `citi-distrilux-design` in light and dark color schemes. Record screenshots and axe results.

Vitest Refactor output (`pnpm test src/app/layouts/erp-sync-status.test.tsx --pool threads --maxWorkers 1 --reporter dot`):

```text
Test Files  1 passed (1)
     Tests  21 passed (21)
```

Playwright Refactor output (recorded with the former `e2e/erp-sync-status.dev.spec.ts` file and `chromium-dev-preview` project; both were replaced in section 6, so rerun it with `pnpm test:e2e e2e/erp-sync-status.spec.ts`):

```text
2 passed (11.4s)
```

The Playwright report attaches screenshots at 390 px and 1280 px in both schemes. All four axe checks reported zero violations.

## 5. Consolidation

- [x] 5.1 Run format, typecheck, lint, tests, strict OpenSpec validation, coverage, build, timezone checks, and Playwright as specified in the execution prompt.
- [ ] 5.2 Verify real-environment readiness with integrated S1-04 and a test API serving S1-05. Record authenticated HTTP 200 and unauthenticated HTTP 401 evidence before real-environment delivery. Still open (2026-12-05): no real-environment 200/401 evidence was recorded; PR #7 lists this check as pending.
- [x] 5.3 Write the change summary, record the ADR decision, and obtain independent Gate 2 approval.
- [ ] 5.4 Prepare the PR evidence for `develop`. Record Bruno's approval and green CI before merge (item 7 of the task checklist). Still open (2026-12-05): PR #7 was merged into `develop` as `6fde183` (2026-11-30) after Antonio's review, but Bruno's approval was not recorded.

Partial verification output (`pnpm format:check`, `pnpm verify`):

```text
All matched files use Prettier code style!
Test Files  17 passed (17)
     Tests  118 passed (118)
Totals: 3 passed, 0 failed (3 items)
```

The build transformed 205 modules. The coverage run passed all 118 tests with 95.06% statement coverage. The timezone script passed four tests in each configured zone. The complete Playwright suite passed all 12 tests.

### Independent Gate 2 review

**FAIL (2026-11-28).** The previous validation run applies to the implementation before the review corrections.

- [x] 5.5 Cover a return to the tab between ticks and start a single five-minute schedule after the tab becomes visible (T06).
- [x] 5.6 Cover unmounting and remounting with the same rejected session beyond the default cache lifetime, then accepting a new confirmed session (T09).
- [x] 5.7 Exercise the Recife formatter under both host timezones, and assert normal styling for recent and empty statuses (T01, T04, T07).
- [x] 5.8 Repeat the applicable evidence and obtain a fresh Gate 2 verdict after the corrections.

Review corrections Red output (`pnpm test src/app/layouts/erp-sync-status.test.tsx --pool threads --maxWorkers 1 -t 'polling sequence|keeps a rejected session'`):

```text
AssertionError: expected [ 1795530600050, 1795530900050, …(1) ] to have a length of 2 but got 3
AssertionError: expected [ 'Bearer test-session', …(2) ] to deeply equal [ 'Bearer test-session', …(1) ]
Tests  2 failed | 19 skipped (21)
```

`pnpm test:datetime-timezones` passed six tests in UTC and six in America/Maceio, including the Recife formatter cases. The two Playwright assertions for recent and empty badge styling passed.

Review corrections Green output (same targeted test command):

```text
Test Files  1 passed (1)
     Tests  2 passed | 19 skipped (21)
```

The complete badge Vitest file then passed all 21 tests. Feature lint and strict change validation also passed.

Review corrections Refactor and repeat verification:

- `pnpm format:check`: all matched files use Prettier code style.
- `pnpm verify`: 17 files and 120 tests passed, and all three OpenSpec items passed.
- `pnpm build`: Vite built the bundle from 205 modules.
- `pnpm test:coverage`: 120 tests passed with 95.17% statement and 95.08% line coverage.
- `pnpm test:datetime-timezones`: six tests passed in each configured timezone.
- `pnpm test:e2e`: all 14 tests passed.

Independent Gate 2 re-review (2026-11-28): **PASS for the local diff.** The reviewer verified T06, T09, T07, and T01/T04 and found no new local blockers. Complete delivery remains pending the S1-04 app integration, S1-05 environment verification, and human PR approval with green CI.

## 6. S1-04 integration

- [x] 6.1 Use published S1-04 commit `de2d1fb` as the local S1-14 base and preserve the existing S1-14 diff.
- [x] 6.2 After Red confirmation, migrate browser coverage from the simulated layout fixture to the normal portal routes and prove T12 fails before authenticated composition.
- [x] 6.3 After Green confirmation, pass the protected S1-04 client from the confirmed session boundary to the header and rerun the integration tests.
- [x] 6.4 Revalidate the combined branch and obtain a fresh independent review of the integration.

S1-04 integration Red output (`pnpm test:e2e e2e/erp-sync-status.spec.ts -g 'confirmed Bearer after signing in' --reporter list`):

```text
Error: expect(locator).toHaveText(expected) failed
Locator: getByRole('banner').getByRole('status')
Expected: "Atualizado em 24/11 às 10h40"
Error: element(s) not found
1 failed
```

The seller successfully signed in and reached `/clientes` before the missing-badge assertion. The 21 badge Vitest cases passed.

S1-04 integration Green output (same Playwright command):

```text
1 passed (8.7s)
```

The full browser file passed five tests, including the axe checks in both themes. The Vitest run for the badge, session boundary, and providers passed 53 tests.

S1-04 integration Refactor and full verification (`de2d1fb` baseline):

- The first `pnpm verify` run reported six legacy session assertions against any status element or the previous single-query cache. The assertions now check the session loader text and expect the authenticated ERP query in the new user's cache.
- `pnpm format:check`: all matched files use Prettier code style.
- `pnpm verify`: 31 files and 226 tests passed, and all four OpenSpec items passed.
- `pnpm build`: Vite built the bundle from 219 modules.
- `pnpm test:coverage`: 226 tests passed with 97.18% statement and 97.12% line coverage.
- `pnpm test:datetime-timezones`: six cases passed in each configured timezone.
- `pnpm test:e2e`: 32 passed (31.7s). The report includes the authenticated header and both badge themes at 390 px and 1280 px.

Independent Gate 2 verdict on the combined local branch (2026-11-28): **PASS** on S1-04 base `de2d1fb`. T12 and the session-cache assertions were reviewed. A deployed S1-05 check, publication, Bruno's review, and GitHub CI remain pending.

## 7. PR #7 review fixes

- [x] 7.1 Redefine the warning as a late round: limit = `VITE_ERP_SYNC_INTERVAL_MINUTES` (default 60) plus 15 minutes, confirmed by an answer obtained after the limit (T10, T13, T15, T16).
- [x] 7.2 Request the status at the instant the limit is crossed and when the tab returns with an answer five minutes old or from before the limit (T06, T14).
- [x] 7.3 Declare the variable in the environment schema, `.env.example`, the Dockerfile build arguments, CI, and the README.
- [x] 7.4 Run the timezone script in UTC and Asia/Tokyo, including the badge tests.

Review fixes Red output (`pnpm exec vitest run src/app/layouts/erp-sync-status.test.tsx src/shared/lib/env/env.test.ts src/features/erp-sync-status`, before the implementation):

```text
FAIL  src/features/erp-sync-status/__tests__/sync-overdue.test.ts
Error: Failed to resolve import "../lib/sync-overdue"
FAIL  … > never warns while hourly rounds finish within three minutes
AssertionError: expected [ …(12) ] to deeply equal []
FAIL  … > does not warn from an outdated answer when the tab returns at 13h30 after the server synchronized
Error: expect(element).not.toBeInTheDocument()
FAIL  src/shared/lib/env/env.test.ts > environment > uses safe public defaults
AssertionError: expected undefined to be 60
Failed Tests 24
```

Review fixes Green output (same command plus `tests/delivery`):

```text
Test Files  4 passed (4)
     Tests  47 passed (47)
```

Two mutations confirmed the new cases: with a fixed five-minute schedule, five badge tests failed; ignoring a failed request at the limit failed the T15 test. With the Recife formatter switched to the browser timezone, the badge and date tests passed in America/Maceio and failed 20 cases in Asia/Tokyo.

Review fixes verification:

- `pnpm format:check`: all matched files use Prettier code style.
- `pnpm verify`: 32 files and 248 tests passed, and all four OpenSpec items passed.
- `pnpm build`: Vite built the bundle from 219 modules.
- `pnpm test:coverage`: 248 tests passed in a clean run with 97.17% statement and 97.1% line coverage. Other runs timed out pre-existing sign-in and session tests at 5 seconds; the head before the fixes did too.
- `pnpm test:datetime-timezones`: 33 tests passed in UTC and in Asia/Tokyo.
- `pnpm test:e2e`: 32 passed (44.5s).

## 8. PR #7 review fixes, second round

- [x] 8.1 Fix the stale Playwright commands, the missing T11 reference, the empty owner, and the unlinked ADRs (Bruno, items 1, 2 and 5).
- [x] 8.2 Scan `src/features/erp-sync-status` in the literal-color guard.
- [x] 8.3 End the late label with `· desatualizados`, draw the warning icon as a 14 px SVG in `currentColor`, and separate a refresh error from the timestamp with a period (T05, T10, T15; Bruno, item 3).
- [x] 8.4 Keep the menu, brand, e-mail and `Sair` on the first header row at 390 px, with the badge on the second (T08).
- [x] 8.5 Make the S1-04 loader assertions reject any status outside the header instead of one loader text.
- [x] 8.6 Unit-test the status endpoint in the feature folder (Bruno, item 7).
- [x] 8.7 Pin `VITE_ERP_SYNC_INTERVAL_MINUTES=60` in the Vitest and Playwright runs, so a local `.env` with another interval cannot change the test clock.
- [x] 8.8 Obtain an independent Gate 2 verdict on the second round.
- [x] 8.9 Record in `design.md` (decision 2) that a return to the tab during failing requests asks again at once, because freshness counts from the last valid status (Gate 2 observation).

Red output, before each fix:

```text
literal-colors.test.ts: expected [ …(23) ] to deeply equal ArrayContaining{…} (the badge was not scanned)
erp-sync-status.test.tsx: Expected "Dados do ERP de 24/11 às 10h05 · desatualizados", Received "⚠Dados do ERP de 24/11 às 10h05"
erp-sync-status.test.tsx: Expected "Atualizado em 24/11 às 13h02. Não foi possível consultar a sincronização do ERP", Received "Atualizado em 24/11 às 13h02Não foi possível consultar a sincronização do ERP"
erp-sync-status.spec.ts (390 px, long e-mail): expect(received).toBeLessThan(expected) Expected: < 4 Received: 42 (the e-mail sat on a second row)
```

The loader assertions and the endpoint tests guard existing behavior, so mutations stand in for Red. A loader with another text rendered beside the layout passed the previous assertions and fails five cases now. A free-text outcome or a schema without the fraction truncation fails two endpoint cases.

Second-round verification:

- `pnpm format:check`: all matched files use Prettier code style.
- `pnpm verify`: 33 files and 254 tests passed, and all four OpenSpec items passed.
- `pnpm build`: Vite built the bundle from 219 modules.
- `pnpm test:coverage`: 254 tests passed with 97.19% statement and 97.12% line coverage.
- `pnpm test:datetime-timezones`: 33 tests passed in UTC and in Asia/Tokyo.
- `pnpm test:e2e`: 33 passed (31.2s).

Test-run pin (8.7): with `VITE_ERP_SYNC_INTERVAL_MINUTES=30` in a local `.env`, 13 unit tests failed (the header tests and the env default) and, with the variable set in the shell, 2 browser tests in `e2e/erp-sync-status.spec.ts` failed. With the pin, the same runs pass: 43 unit tests in the header and env files, and 6 browser tests in the ERP spec.

Independent Gate 2 verdict on the second round (2026-11-29): **PASS** on `ff7a18b..a66fd3d`, with no blocking findings. The reviewer traced T01–T16 to their tests and checked the overdue limit, the pending and retry states, HTTP 401, the hidden-tab and return paths, the environment schema, and the test-only interval pin. On the pushed branch (Node 22.23.5), the Red run against the original code gave 25 failed and 35 passed (60), plus the `sync-overdue.test.ts` import failure. The pin Red/Green gave 13 failed and 30 passed (43), then 43 passed. Every gate above repeated the same numbers. Bruno's review, the S1-05 environment check, and the rebase on `develop` after #5 and #6 remain pending.

## 9. Merge with `develop` after S1-04 and S1-07

- [x] 9.1 Merge `develop` (S1-04 squash `1c98a26`, S1-07 squash `63af808`) into the branch and resolve the header, session boundary, session cache and change index conflicts.
- [x] 9.2 Mount `portalRoutes` in the header test now that S1-07 removed `createPortalRoutes`; without a session the portal opens `/entrar` and sends no status request (T09).
- [x] 9.3 Test that `Sair` sends no further status request (T09). The test guards behavior S1-07 already had, so it has no Red.
- [x] 9.4 Require the ERP status client in `AppLayout`: the session boundary is now its only caller.
- [x] 9.5 Record the interval coupling with the back-end Cron in ADR-0004 (Bruno's review, item 2) and Antonio's approval of the interval + 15 minutes rule (item 1).

Verification after the merge (Node 24.12.0, pnpm 12.5.1):

- `pnpm format:check` and `git diff --check`: clean.
- `pnpm verify`: 37 files and 321 tests passed, and all five OpenSpec items passed.
- `pnpm build`: Vite built the bundle from 224 modules.
- `pnpm test:datetime-timezones`: 33 tests passed in UTC and in Asia/Tokyo.
- `CI=1 pnpm test:e2e`: 54 passed.
