---
change_id: railway-build-args
date: 2026-11-26
status: in-progress
owners: []
tags: [deployment, docker, configuration]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-05-railway-build-args/
---

# S1-15 Build arguments for the portal image

## Objective

Let the portal image built by Railway call the API configured for its
environment. Vite embeds the `VITE_*` values at build time, and Railway passes
service variables to a Dockerfile build only as declared build arguments.

## Change made

- The `builder` stage of the Dockerfile declares `VITE_APP_NAME`,
  `VITE_APP_URL`, and `VITE_API_URL` as build arguments before `pnpm build`.
  - Each argument defaults to the schema default, so a build without arguments
    keeps the local defaults.
  - An `ENV` line exports the three values to the build.
- `tests/delivery/dockerfile.test.ts` derives the expected arguments from
  `envSchema.parse({})`. For each one, it requires a matching
  `ARG <name>=<default>` line in the `builder` stage, before the build step.
- The README section on static delivery explains the build arguments.

## Resulting behavior

- `docker build --build-arg VITE_API_URL=<url>` produces a portal whose served
  JavaScript calls `<url>`.
- A build without arguments produces the same portal as before, calling
  `http://localhost:3001`.
- A public variable added to the schema but missing from the Dockerfile fails
  `pnpm test`.

## Impact

- **API contract:** no change.
- **Runtime:** no change to the environment schema or its validation.
- **Delivery:** the values stay in the builder stage; the Nginx image does not
  carry them.
- **Security:** build arguments carry only public values, which are already
  embedded in the browser bundle. Secrets must never become build arguments.
- **Risk:** a deployment that omits a variable still builds with the localhost
  default. Check the browser network panel after each deploy.

## Validations executed

The gates ran locally on Node.js v24.12.0; CI uses Node.js 22.

- Red, `pnpm exec vitest run tests/delivery/dockerfile.test.ts`:
  `Tests  1 failed (1)`, with
  `AssertionError: ARG VITE_APP_NAME=DistriLux Portal: expected -1 to be greater than -1`.
- Green, the same command after the Dockerfile change: `Tests  1 passed (1)`.
- Refactor, the same command with no structural change: `Tests  1 passed (1)`.
- Image with `--build-arg VITE_API_URL=https://api.example.test`:
  - the build exited with code 0;
  - the running container answered `/health.json` with `200`;
  - its bundle `/assets/index-BghbyVC9.js` contained `https://api.example.test`
    once.
- Image without build arguments:
  - the build exited with code 0;
  - `/health.json` answered `200`;
  - its bundle `/assets/index-BSvjRUiO.js` contained `http://localhost:3001` once
    and did not contain `api.example.test`.
- `pnpm format:check`: `All matched files use Prettier code style!`
- `pnpm verify`, with typecheck, lint, tests, OpenSpec, and skills:
  - `Test Files  16 passed (16)` and `Tests  66 passed (66)`;
  - `openspec validate --all --strict` printed
    `Totals: 1 passed, 0 failed (1 items)`;
  - the skills checks passed;
  - exit code 0.
- `pnpm test:coverage`: `Tests  66 passed (66)`; all files at 99.16%
  statements, 94.87% branches, 96.66% functions, and 99.15% lines.
- `pnpm build`: exit code 0, `built in 380ms`.
- `pnpm test:e2e`, run before opening the pull request because
  `CONTRIBUTING.md` asks for it on static delivery changes: `3 passed`.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-railway-build-args/proposal.md)
- Specifications: Not applicable. The change sets `skip_specs: true` because no
  spec-level behavior changes.
- [Design](../../openspec/changes/archive/2026-12-05-railway-build-args/design.md)
- [Tasks](../../openspec/changes/archive/2026-12-05-railway-build-args/tasks.md)
- ADR: Not applicable here. The cross-cutting decision to host the portal and
  the API on Railway is recorded in `pta-back` ADR-0005 ("Hosting on Railway and
  Supabase"). This change only implements its consequence for the portal image:
  a local delivery detail with no alternative that would outlive it.

## Usage

On Railway, set `VITE_API_URL`, `VITE_APP_URL`, and `VITE_APP_NAME` as service
variables and redeploy. Locally, pass them with `--build-arg`.

## Implementation notes

The defaults in the Dockerfile repeat the schema defaults on purpose. An empty
build argument would reach Vite as an empty string, which `z.url()` rejects at
page load. The guard test keeps the two in sync.
