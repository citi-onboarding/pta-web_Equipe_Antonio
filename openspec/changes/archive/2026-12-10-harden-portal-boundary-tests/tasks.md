## 1. SDD

- [x] 1.1 Confirm the baseline (`develop` at `25b144d`) and the tests-only scope (`skip_specs: true`)

## 2. Tests (Red evidence by mutation or expected failure)

- [x] 2.1 T01–T03: write `e2e/role-matrix.spec.ts`, run, mutate the guard, revert
- [x] 2.2 T04–T08: write `src/app/routes/untrusted-api-text.test.tsx`, run, mutate each renderer, revert
- [x] 2.3 T09–T10: write `tests/delivery/nginx.test.ts`, run, mutate `nginx.conf`, revert
- [x] 2.4 T11–T12: extend `tests/delivery/vite-build-env.test.ts`, run, mutate the env schema, revert
- [x] 2.5 T13: passive `curl -sI` on the published portal

## 3. Green and Refactor

- [x] 3.1 No production change; review the new tests for duplication and keep them green

## 4. Consolidation

- [x] 4.1 Run `format:check`, `verify` (typecheck included), `test:coverage`, `build`, `test:e2e`
- [x] 4.2 `openspec validate --all --strict`
- [x] 4.3 Write `docs/changes/harden-portal-boundary-tests.md` and update its index
