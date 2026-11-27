## Why

S1-15 prepares the portal for the client-facing DistriLux environment on Railway, which builds this repository's Dockerfile. Vite inlines every `VITE_*` value at build time, and Railway passes service variables to a Dockerfile build only as declared build arguments. The Dockerfile declares none, and `.dockerignore` excludes `.env*`, so the deployed portal would ignore the Railway variables and call `http://localhost:3001`.

## What Changes

- Declare a build argument for `VITE_APP_NAME`, `VITE_APP_URL`, and `VITE_API_URL` in the `builder` stage, before `pnpm build`.
  - Each argument defaults to the value the environment schema already defaults to, so a build without arguments behaves as it does today.
  - Each argument is exported to the build environment.
- Add a delivery guard test that fails when a variable of the environment schema has no build argument with its schema default before the build step.
- Document the build arguments in the README section on static delivery.
- Scope excludes:
  - any change to `src/shared/lib/env` or its defaults;
  - `vercel.json`, which is kept;
  - `nginx.conf`;
  - Railway configuration or a Railway configuration file.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No spec-level behavior changes: the portal reads the same validated public variables. The change sets `skip_specs: true`.

## Impact

- **Business:** the client-facing portal reaches the API configured for its environment instead of `localhost`.
- **Security:** build arguments carry only public values, which are already embedded in the browser bundle. Secrets must never become build arguments.
- **API contract:** no change.
- **Delivery:** `docker build --build-arg VITE_API_URL=<url> .` builds a portal for that API. Without arguments, the image keeps today's defaults.
- **Documentation:** the README and the change summary. The hosting decision is recorded in `pta-back` ADR-0005.
