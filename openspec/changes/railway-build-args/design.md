## Context

See [proposal.md](proposal.md) for the motivation.

- `src/shared/lib/env/env.ts` passes each `import.meta.env.VITE_*` value to `parseEnvironment`, and it does so when the page loads.
- The schema gives each value a default.
- Zod applies `.default()` only to `undefined`. An empty string reaches `z.url()`, which rejects it, so the portal throws `Invalid environment variables` and renders nothing.
- Railway matches a Dockerfile `ARG` to the service variable of the same name.

## Goals / Non-Goals

**Goals:**

- Hold the delivery invariant: every key of the environment schema has an `ARG` with its schema default in the `builder` stage, before `pnpm build`. A guard test enforces it.

**Non-Goals:**

- Failing the build when a deployment omits a variable. That would change how local and CI builds behave, and it belongs in its own change if the team wants it.

## Decisions

- **Default each build argument to the schema default.** A build without arguments keeps today's output. An `ARG` without a default could reach Vite as an empty string, which would make the portal render nothing. Alternatives rejected:
  - `ARG` without defaults. This risks the blank page described above.
  - Treating empty strings as missing in the schema. That changes runtime behavior, which is outside this change.
- **Export the arguments with `ENV` in the `builder` stage.** Vite reads `VITE_*` from the process environment during `pnpm build`. `ENV` makes them visible to that step. The values stay in the builder stage and never reach the Nginx image.
- **Derive the expected arguments from the schema in the guard test.** A new public variable added to the schema but not to the Dockerfile fails `pnpm test`. Alternatives rejected:
  - Hardcode the three names in the test. A new variable would be missed.
  - Rely on a Railway deploy. A missing value fails silently, and the portal calls `localhost`.

## Risks / Trade-offs

- **A deployment that omits a variable still builds with the localhost default** → After each deploy, check in the browser network panel that requests go to the deployment's API.
- **Changing a variable requires a rebuild** → Railway rebuilds on redeploy, and the README says so.
