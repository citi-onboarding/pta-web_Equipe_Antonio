---
change_id: stabilize-portal-build-and-tests
date: 2026-12-05
status: in-progress
owners: [Kaio Ruan da Silva Barros]
tags: [build, testing, ci, environment]
related_adrs: [ADR-0004]
openspec_change: openspec/changes/archive/2026-12-06-stabilize-portal-build-and-tests/
---

# S2-24 A validated portal build and a stable test suite

## Objective

Stop the portal build when a public `VITE_*` variable is invalid. Keep the unit suite passing on a machine whose CPU is busy, and keep two older tests honest without fixed waits or `focus()` calls.

## Change made

- **Build check.** A Vite plugin in `vite.config.ts` (`distrilux:validate-public-environment`) runs the existing `parseEnvironment` from `src/shared/lib/env/schema.ts` on `config.env` at `configResolved`, only when the command is `build`.
  - The dev server, the preview and Vitest keep the check the portal already runs when the page loads.
  - The config imports the schema with its `.ts` extension, which Vite's native config loader requires, so `tsconfig.json` allows `.ts` imports. `noEmit` is already set.
- **Limit message.** The interval's `max(1440)` now says `Use a positive whole number of minutes, up to 1440 (one day).`. The accepted values are the same.
- **Stable suite.**
  - Vitest runs with `maxWorkers: 4` and `testTimeout: 30_000`.
  - `src/shared/testing/setup.ts` sets the Testing Library `asyncUtilTimeout` to 5 s.
  - Tests that set their own limit keep it.
- **Router tests.** The two 50 ms waits in `src/app/router.test.tsx` are gone.
  - The tests assert that the denied page's query, built from the feature's own query options, was never created, and that no request was sent.
  - `renderPortal` accepts an optional query client.
- **Races fixed in tests** (owner's decision):
  - `src/app/order-list.test.tsx` waits for the full `Suape` customer search before choosing a suggestion;
  - `src/app/providers.test.tsx` waits for the sign-in form after a rejected token is cleared.
- **Keyboard E2E.** `e2e/sales-dashboard.spec.ts` reaches the week tab, the seller filter and the overdue customer with Tab and Shift+Tab, asserting `toBeFocused()` at each step. It has no `focus()` calls.

## Resulting behavior

- **Invalid variable.** `pnpm build` with `VITE_ERP_SYNC_INTERVAL_MINUTES=3600` exits with code 1 before writing `dist/`. It prints `Invalid environment variables:`, `✖ Use a positive whole number of minutes, up to 1440 (one day).` and `→ at VITE_ERP_SYNC_INTERVAL_MINUTES`. Any other schema violation, such as `VITE_SALES_DASHBOARD_SOURCE=real`, also stops the build and names its variable.
- **Valid variables.** `pnpm build` succeeds as before.
- **Dev server, preview and tests.** An invalid value is still reported by the page-load check, not at start-up.
- **Busy machine.** With every logical core busy, `pnpm test:coverage` passed three runs in a row, 1129 of 1129 tests each.

## Impact

- **Deployments.**
  - Vercel, Docker and Playwright all run `pnpm build`, so a deployment with an invalid public variable now fails at build time instead of publishing a portal that does not open.
  - Unset variables still take the schema defaults.
- **CI.** The runner has 4 vCPU and moves from 3 to 4 Vitest workers. The job duration is reported in the pull request.
- **Local runs.** Idle `pnpm test:coverage` on a 16-core machine took 137.47 s with 0 failures, against 131.64 s with 3 failures at the base `0abfcc4`.
- **Test failures.** A failing test now takes up to 30 s, or 5 s for a Testing Library wait, to report.
- **No runtime change.** Product code is unchanged apart from the schema message.

## Validations executed

On head `f055a31`, Node 22.23.2, machine idle:

| Command                                                                 | Result                                                                                 |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `pnpm format:check`                                                     | `All matched files use Prettier code style!`                                           |
| `pnpm verify`                                                           | `Tests 1129 passed (1129)`; OpenSpec `Totals: 9 passed, 0 failed`; skills check passed |
| `pnpm test:coverage`                                                    | `Tests 1129 passed (1129)`, `Duration 137.47s`, all files 97.48 % lines                |
| `pnpm build`                                                            | `✓ built in 1.06s`                                                                     |
| `pnpm test:e2e`                                                         | `172 passed (3.0m)`                                                                    |
| `pnpm exec openspec validate stabilize-portal-build-and-tests --strict` | `Change 'stabilize-portal-build-and-tests' is valid`                                   |

Proof runs:

- **Invalid build.** `VITE_ERP_SYNC_INTERVAL_MINUTES=3600 pnpm build` exited 1 with the message above. The PowerShell form, `$env:VITE_ERP_SYNC_INTERVAL_MINUTES='3600'; pnpm build`, exited 1 with the same message.
- **Busy CPU.** Three `pnpm test:coverage` runs under 16 busy threads, with the CPU at 100 %:
  - all three passed 1129 of 1129, in 488 s, 465 s and 497 s;
  - the slowest test took 11.6 s;
  - free memory never fell below 470 MB.
- **Temporary mutations.**
  - Rendering the page behind the denial failed the 6 router tests without any wait.
  - Taking the selected tab out of the tab order failed the keyboard E2E, while the old `focus()` version still passed.

## Related artifacts

- Proposal: `openspec/changes/archive/2026-12-06-stabilize-portal-build-and-tests/proposal.md`
- Design, with the measurements: `openspec/changes/archive/2026-12-06-stabilize-portal-build-and-tests/design.md`
- Tasks: `openspec/changes/archive/2026-12-06-stabilize-portal-build-and-tests/tasks.md`
- Specifications: Not applicable (`skip_specs: true`, no spec-level behaviour changes).
- ADR: [ADR-0004](../adr/0004-erp-sync-interval-in-the-portal-build.md). This change closes the negative consequence it recorded (an invalid value failed only when the portal loaded); the ADR now says `pnpm build` fails on an empty or invalid value.

## Usage

- Set public variables as before. A wrong value now fails `pnpm build` with the variable's name and the schema message.
- Remember that every `VITE_*` value is public: never put a secret there.
- To check a deployment's values locally, run `pnpm build` with the same variables. In PowerShell, set each one with `$env:NAME='value'` first.

## Implementation notes

- The `order-list` race could not be reproduced on demand, so its exact cause is not proven. The test now fails if the full search never happens.
- Other E2E files still use `focus()`, 13 calls in 6 files. They are out of this change's scope and listed as a suggestion in the pull request.
- An open pull request (S2-16, web #33) also edits `src/shared/lib/env/schema.ts` and has a third 50 ms wait in its tests. Whichever merges second resolves the overlap.
