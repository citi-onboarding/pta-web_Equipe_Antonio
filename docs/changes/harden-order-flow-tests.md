---
change_id: harden-order-flow-tests
date: 2026-12-11
status: in-progress
owners: [Bruno Rodrigues]
tags: [testing, orders, S3-41]
related_adrs: [ADR-0011]
openspec_change: openspec/changes/harden-order-flow-tests/
---

# Harden order flow tests

## Objective

Prove the order flow across seller and finance roles, guard against duplicate actions, and expose offline mutation behavior and inconsistent approval data.

## Change made

Added Vitest cases for offline order mutations, finance queue responses and recovery, a Playwright environment contract test, and a two-context order flow E2E backed only by local route fakes. Added a second preview for API-mode order E2E.

## Resulting behavior

- The test suite asserts one submit, forward, and approval request across two role sessions.
- Offline order creation, contact recording, and item replacement fail promptly and are not replayed after reconnect.
- Every Playwright web server has all source settings; the order-flow server selects API mode for orders and customer lookup.
- Finance approval visibility follows both the API flag and the 2,000 basis-point ceiling.

## Impact

No API or backend contract changes. The E2E job performs two sequential builds and starts two previews, increasing CI duration while avoiding concurrent build pressure.

## Validations executed

- `VITEST_MAX_WORKERS=2 pnpm exec vitest run src/app/order-flow.test.tsx src/app/routes/at-risk-customers-page.test.tsx src/app/finance-decisions.test.tsx src/app/finance-queue.test.tsx tests/delivery/playwright-env.test.ts`: passed (146 tests).
- `pnpm exec playwright test e2e/order-two-roles.spec.ts --workers=1`: passed (1 test).
- `VITE_CUSTOMER_LOOKUP_SOURCE=example VITE_TRIAGE_SOURCE=example VITEST_MAX_WORKERS=2 pnpm verify`: passed (172 files, 2,875 tests; strict OpenSpec validation and skill checks passed).
- `pnpm format:check`: passed.
- `pnpm exec openspec validate harden-order-flow-tests --strict`: passed; full strict validation passed (22 items).

## Related artifacts

- Proposal: `openspec/changes/harden-order-flow-tests/proposal.md`
- Design: `openspec/changes/harden-order-flow-tests/design.md`
- Tasks: `openspec/changes/harden-order-flow-tests/tasks.md`
- ADR: `docs/adr/0011-sequential-playwright-preview-builds.md`
- Delta specs: `openspec/changes/harden-order-flow-tests/specs/orders/spec.md`, `specs/churn-risk/spec.md`, and `specs/portal-delivery/spec.md`.

## Usage

CI runs the API-mode scenario through the `order-api` Playwright project. Locally, run `pnpm exec playwright test e2e/order-two-roles.spec.ts --workers=1`.

## Implementation notes

A1, A2, A3, A4, and A5 are covered and fixed in the single consolidated pull request. A3 was confirmed by the offline replacement test before applying `networkMode: always` and `retry: false`. The finance queue query retries a failed read once before showing the recovery action.
