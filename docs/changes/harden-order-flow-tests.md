---
change_id: harden-order-flow-tests
date: 2026-12-11
status: in-progress
owners: [Bruno Rodrigues]
tags: [testing, orders, S3-41]
related_adrs: []
openspec_change: openspec/changes/harden-order-flow-tests/
---

# Harden order flow tests

## Objective

Prove the order flow across seller and finance roles, guard against duplicate actions, and expose offline mutation behavior and inconsistent approval data.

## Change made

Added Vitest cases for offline order mutations, finance queue responses and recovery, a Playwright environment contract test, and a two-context order flow E2E backed only by local route fakes. Added a second preview for API-mode order E2E.

## Resulting behavior

- The two-role browser test asserts one draft creation, submit, forward, and approval request using the API contract fake. It checks the seller's offline create error with axe at phone and desktop widths.
- Creating an API draft offline shows the generic create error `Não foi possível criar o pedido. Tente novamente.` and sends no request. Reconnecting requires a fresh click.
- Offline contact recording and item replacement fail promptly and are not replayed after reconnect. A quantity confirmed offline during another save is discarded while the earlier save may complete.
- Every Playwright web server has all source settings; the order-flow server selects API mode for orders and customer lookup.
- Finance approval visibility follows both the API flag and the 2,000 basis-point ceiling.
- Finance queue reads are not retried automatically. If the reread after a decision fails, `Tentar de novo` rereads the queue and unlocks decisions after success without repeating the approval or rejection request.

## Impact

No API or backend contract changes. The E2E job builds and starts two previews, increasing CI duration. The web server commands use plain `pnpm` commands only, so they run in any shell (Playwright uses cmd.exe on Windows).

## Validations executed

- `pnpm exec vitest run src/app/order-flow.test.tsx src/app/finance-decisions.test.tsx tests/delivery/playwright-env.test.ts -t 'S3-41'`: 8 passed in 3 files.
- `VITE_CUSTOMER_LOOKUP_SOURCE=example VITE_TRIAGE_SOURCE=example VITEST_MAX_WORKERS=3 OPENSPEC_TELEMETRY=0 pnpm verify`: TypeScript and ESLint completed, 3,056 tests passed in 194 files, 26 OpenSpec items validated, and skills checks passed on `1223df7`.
- `pnpm format:check`: all matched files use Prettier code style.
- The isolated `order-api` Chromium scenario passed against the local Vite server on `efee54a`, including the offline alert, both double-clicks, and the seller's sent status. [PR #84](https://github.com/citi-onboarding/pta-web_Equipe_Antonio/pull/84) records the full Chromium job for the reviewed commit.

## Related artifacts

- Proposal: `openspec/changes/harden-order-flow-tests/proposal.md`
- Design: `openspec/changes/harden-order-flow-tests/design.md`
- Tasks: `openspec/changes/harden-order-flow-tests/tasks.md`
- ADR: Not applicable.
- Delta specs: `openspec/changes/harden-order-flow-tests/specs/orders/spec.md`, `specs/churn-risk/spec.md`, and `specs/portal-delivery/spec.md`.

## Usage

CI runs the API-mode scenario through the `order-api` Playwright project. Locally, run `pnpm exec playwright test e2e/order-two-roles.spec.ts --workers=1`.

## Implementation notes

A1 through A5 are covered in the consolidated pull request. The second preview is a test setup, not an architectural decision, so no ADR applies. The finance queue keeps `retry: false` from S2-25. The review fixes reuse established mutation and queue-read behavior without adding a dependency.
