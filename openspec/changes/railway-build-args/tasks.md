## 1. SDD

- [x] 1.1 Bound the S1-15 web task. It has no pending decisions; the hosting decision is recorded in `pta-back` ADR-0003.
- [x] 1.2 Write the proposal and design, and declare `skip_specs: true` because no spec-level behavior changes.
- [x] 1.3 Run `openspec validate railway-build-args --strict` and review the artifacts with the manager.

## 2. Red

- [x] 2.1 The developer writes the delivery guard test in `tests/delivery/`. For every key of the environment schema, the `builder` stage must declare `ARG <key>=<schema default>` before the `pnpm build` step.
- [x] 2.2 Run the guard test and record the failure against the current Dockerfile. `pnpm exec vitest run tests/delivery/dockerfile.test.ts` — `Tests  1 failed (1)`: `AssertionError: ARG VITE_APP_NAME=DistriLux Portal: expected -1 to be greater than -1`.

## 3. Green

- [x] 3.1 In the `builder` stage, before `RUN pnpm rebuild && pnpm build`:
  - declare one `ARG` with the schema default for each public variable;
  - export the variables with `ENV`.
- [x] 3.2 Run the guard test and record that it passes. `pnpm exec vitest run tests/delivery/dockerfile.test.ts` — `Tests  1 passed (1)`.

## 4. Refactor

- [x] 4.1 Review the Dockerfile and the guard test for clarity without changing behavior, and keep the test green. No structural change was needed. `pnpm exec vitest run tests/delivery/dockerfile.test.ts` — `Tests  1 passed (1)`.

## 5. Consolidation

- [x] 5.1 Build the image with and without `--build-arg VITE_API_URL=https://api.example.test`, and confirm which URL the served JavaScript contains.
- [x] 5.2 Document the build arguments in the README section on static delivery.
- [x] 5.3 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, and `pnpm build`. All passed; the results are recorded in `docs/changes/railway-build-args.md`.
- [x] 5.4 Write `docs/changes/railway-build-args.md` from `docs/templates/change.md`. Record that no ADR is needed here because `pta-back` ADR-0003 holds the hosting decision.
- [x] 5.5 Review the branch against the repository rules and prepare the pull request.
