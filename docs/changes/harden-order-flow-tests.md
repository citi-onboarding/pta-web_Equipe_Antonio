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
- Offline mutation findings remain expected failures on the test branch until their isolated fix PRs are merged.
- Finance approval visibility follows both the API flag and the 2,000 basis-point ceiling.

## Impact

No API or backend contract changes. The E2E job performs two sequential builds and starts two previews, increasing CI duration while avoiding concurrent build pressure.

## Validations executed

- `VITEST_MAX_WORKERS=2 pnpm exec vitest run src/app/order-flow.test.tsx src/app/routes/at-risk-customers-page.test.tsx src/app/finance-decisions.test.tsx tests/delivery/playwright-env.test.ts`: 140 passed, 6 expected failures (latest run before the boundary case was added; rerun pending).
- `pnpm exec playwright test e2e/order-two-roles.spec.ts --workers=1`: passed (1 test).
- `pnpm typecheck`: passed.
- `openspec validate harden-order-flow-tests --strict`: passed before implementation.

## Related artifacts

- Proposal: `openspec/changes/harden-order-flow-tests/proposal.md`
- Design: `openspec/changes/harden-order-flow-tests/design.md`
- Tasks: `openspec/changes/harden-order-flow-tests/tasks.md`
- ADR: `docs/adr/0011-sequential-playwright-preview-builds.md`
- Specs: Not applicable (`skip_specs: true`, tests and tooling only).

## Usage

CI runs the API-mode scenario through the `order-api` Playwright project. Locally, run `pnpm exec playwright test e2e/order-two-roles.spec.ts --workers=1`.

## Implementation notes

A4 is fixed in its own stacked PR; the base test branch intentionally retains its expected-failure marker. A3 is not fixed until its intended failure is confirmed.
