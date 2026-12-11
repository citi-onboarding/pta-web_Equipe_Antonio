## 1. SDD

- [x] 1.1 Write the proposal and declare `skip_specs: true`. No design document: the change is local to one hook and needs no decision record.
- [x] 1.2 Map each scenario of the task's test table to a test and pass the independent prompt review (Gate 1).

## 2. Red: the developer writes the tests first

- [x] 2.1 Add an opt-in strict mode flag to the portal test harness.
- [x] 2.2 Write `src/app/routes/contract-proposal-decision.test.tsx` (strict mode decisions, the held notices read, and the leave and sign-out guards).
- [x] 2.3 Run it against the current hook and record the failures.

## 3. Green

- [x] 3.1 Mark the hook alive on effect setup.
- [x] 3.2 Open the contract list without awaiting the invalidation.

## 4. Refactor

- [x] 4.1 Review the hook and the tests for clarity without changing behaviour. No structural change was needed.

## 5. Consolidation

- [x] 5.1 Run `openspec validate fix-contract-decision-navigation --strict`, `pnpm format:check`, `pnpm verify` (includes typecheck), `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e e2e/contract-proposal.spec.ts`.
- [x] 5.2 Write `docs/changes/fix-contract-decision-navigation.md` and add its row to `docs/changes/README.md`.

No interface review in light and dark schemes: no markup, copy or style changes.
