## 1. SDD

- [x] 1.1 Write the proposal and declare `skip_specs: true`. No design document: the change is local to one hook and needs no decision record.

## 2. Red

- [x] 2.1 Add a test: a confirmation that answers after the manager left marks the cached contract list and contract notices stale, using their real query keys.
- [x] 2.2 Run it against the current hook and record the failure.

## 3. Green

- [x] 3.1 Invalidate the `contracts` queries before the still-open check, without awaiting.

## 4. Refactor

- [x] 4.1 Review the hook and the test for clarity without changing behaviour. No structural change was needed.

## 5. Consolidation

- [x] 5.1 Run `openspec validate fix-contract-confirmation-stale-list --strict`, `pnpm format:check`, `pnpm verify` (includes typecheck), `pnpm test:coverage` and `pnpm build`.
- [x] 5.2 Write `docs/changes/fix-contract-confirmation-stale-list.md` and add its row to `docs/changes/README.md`.

No interface review in light and dark schemes: no markup, copy or style changes. No e2e: no route or visible behaviour changes while the page is open.
