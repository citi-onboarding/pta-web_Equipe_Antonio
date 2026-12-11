---
change_id: fix-contract-confirmation-stale-list
date: 2026-12-11
status: in-progress
owners: [Bruno Rodrigues]
tags: [document-triage, contracts]
related_adrs: []
openspec_change: openspec/changes/fix-contract-confirmation-stale-list/
---

# Contract list goes stale when a confirmation answers after the page was left

## Objective

Finding `S3-39-A3`: confirming a contract proposal did not mark the cached contract lists stale when the manager had already left the page. The server creates the contract, but the list could omit it until its data went stale on its own. The goal is for the contract list to refresh after a confirmation whether or not the page is still open.

## Change made

In `use-contract-proposal-decision.ts`, `invalidateQueries({ queryKey: ["contracts"] })` now runs right after the decision is recorded and before the "page still open" check. It is still not awaited. Navigation to the contract list (`onConfirmed`) stays behind the check, so a page that was left or signed out still navigates nowhere.

## Resulting behavior

- Confirming while the page is open: unchanged, the contract list opens.
- Confirming and leaving before the answer: the page stays where the manager went, and the cached contract queries are marked stale, so the next visit to the list reads the new contract.
- Signing out before the answer: still no navigation; invalidating an already cleared cache has no effect.
- Discarding: unchanged. It creates no contract.

## Impact

No change to routes, requests, payloads, messages, markup or environment.

## Validations executed

Node 22, pnpm 12.5.1, `VITE_CUSTOMER_LOOKUP_SOURCE=example VITE_TRIAGE_SOURCE=example`, `VITEST_MAX_WORKERS=2`.

- Red, `pnpm exec vitest run src/app/routes/contract-proposal-decision.test.tsx --maxWorkers=2` against the unchanged hook: `Tests 1 failed | 10 passed (11)`, failing on `expected false to be true` for `isInvalidated`.
- Green, same file after the change: all 11 pass. `src/app/routes` and `src/features/document-triage`: `Test Files 40 passed (40)`, `Tests 791 passed (791)`.
- `openspec validate fix-contract-confirmation-stale-list --strict`: `Change 'fix-contract-confirmation-stale-list' is valid`.
- `pnpm format:check`: `All matched files use Prettier code style!`
- `pnpm verify`: typecheck and lint passed. The test step failed twice on the same test, `src/app/providers.test.tsx > removes previously loaded customer results when a search refresh returns 401` (`expected [ …(3) ] to have a length of 2 but got 3`, a count of requests after a fixed 500 ms wait; the file took 30 s under load). It is outside this change (customer search, not contracts). It passed 3 of 3 runs of the file alone, and in the full runs of `pnpm exec vitest run` and `pnpm test:coverage`. Because the test step failed, `pnpm verify` did not reach its last two steps, so they were run on their own: `pnpm spec:validate`, `Totals: 24 passed, 0 failed (24 items)`, and `pnpm skills:check`, passed.
- `pnpm test:coverage`: `Test Files 173 passed (173)`, `Tests 2889 passed (2889)`; statements 97.64%, branches 95.16%, functions 98.76%, lines 98.56%.
- `pnpm build`: `✓ built in 840ms`.
- `pnpm test:e2e`: not run. No route or visible behavior changes while the page is open.

## Related artifacts

- [Proposal](../../openspec/changes/fix-contract-confirmation-stale-list/proposal.md)
- [Tasks](../../openspec/changes/fix-contract-confirmation-stale-list/tasks.md)
- Specifications: Not applicable (`skip_specs: true`; the behaviour is specified by `openspec/changes/confirm-contract-proposal/`).
- Design: Not applicable, the change is local to one hook.
- ADR: Not applicable. A local, reversible fix that changes no boundary, contract, dependency or security rule.

## Usage

Not applicable: the manager uses the page as before.

## Implementation notes

- Found by a read-only bug review of commits `e9bfdf8` and `b98cf26` (`S3-39-A3`, low severity).
- The test seeds the real cache keys of the contract list and of the contract notices (`contractsQueryOptions` and `noticesQueryOptions`), so it fails if either one leaves the `contracts` family the hook invalidates.
- The pause between Red and Green was confirmed by the person running the task.
- No refactor was needed after Green.
- The unrelated flaky test above is not touched here; it deserves its own task.
