# DistriLux Portal

A scalable foundation for React single-page applications that consume external APIs. The repository enforces architectural boundaries while providing routing, server-state management, testing, CI, and production-ready static delivery.

## Included

- React 19 and Vite
- React Router with home, route error, and not-found states
- TanStack Query with conservative shared defaults
- TypeScript strict mode
- Tailwind CSS 4 through the official Vite plugin
- ESLint architecture boundaries, kebab-case naming, and no barrel files
- Zod-validated public environment variables and API contracts
- Extensible Fetch API client with timeout, abort, auth hooks, and typed errors
- Vitest, Testing Library, MSW, V8 coverage, Playwright, and axe
- Prettier, Husky, lint-staged, and GitHub Actions checks: format, verify and build, then the browser tests in Chromium
- Static Docker delivery through an unprivileged Nginx image
- Project initializer, feature generator, and removable example

## Requirements

- Node.js 22 (22.12 or a later 22.x; `.nvmrc` holds the line)
- pnpm 12 or later (enable it with `corepack enable`)
- Docker for container validation

## Start a project

After creating a repository from this template:

```bash
pnpm install --frozen-lockfile
pnpm init:project --name "Operations Console"
pnpm dev
```

The initializer changes package and application names, creates `.env.local`, removes the example feature, and refuses to run twice. Development is available at [http://localhost:5173](http://localhost:5173).

To work on the boilerplate itself, skip `init:project` and copy the environment file manually:

```bash
cp .env.example .env.local
pnpm dev
```

## Architecture

```text
src/app       Router, providers, routes, and application composition
    ↓
src/features  Independent business capabilities
    ↓
src/shared    Domain-independent infrastructure and primitives
```

ESLint enforces the direction. Features cannot import other features, and shared code cannot import app or feature code. Import concrete modules directly instead of creating `index.ts` barrels.

Read [docs/architecture.md](docs/architecture.md) for the rules and [docs/boilerplate-guide.md](docs/boilerplate-guide.md) for the complete Portuguese guide.

## Environment

All frontend environment values are public and embedded during `vite build`:

| Variable                         | Default                 | Purpose                                                                                                    |
| -------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| `VITE_APP_NAME`                  | `DistriLux Portal`      | Browser title and display name                                                                             |
| `VITE_APP_URL`                   | `http://localhost:5173` | Public application URL                                                                                     |
| `VITE_API_URL`                   | `http://localhost:3001` | pta-api base URL (no path); `https://`, or `http://` on `localhost`/`127.0.0.1`                            |
| `VITE_ERP_SYNC_INTERVAL_MINUTES` | `60`                    | Minutes between ERP sync rounds, 1-1440                                                                    |
| `VITE_SALES_DASHBOARD_SOURCE`    | `example`               | Sales dashboard data: `example` shows labelled sample data, `api` calls the pta-api routes                 |
| `VITE_CHURN_RISK_SOURCE`         | `example`               | Churn risk list: `example` shows labelled samples, `api` calls the protected S3-01 routes                  |
| `VITE_CUSTOMER_LOOKUP_SOURCE`    | `example`               | Customer lookup data: `example` shows labelled samples, `api` selects protected pta-api reads              |
| `VITE_ORDERS_SOURCE`             | `api`                   | Orders: `api` uses the server. `example` shows labelled sample orders and keeps drafts for the current tab |
| `VITE_TRIAGE_SOURCE`             | `example`               | Document triage data: `example` shows labelled samples, `api` selects protected pta-api calls              |
| `VITE_HISTORY_LOAD_SOURCE`       | `example`               | History load report: `example` shows labelled sample data, `api` calls the ADMIN pta-api routes            |
| `VITE_CONTRACTS_SOURCE`          | `example`               | Manager contracts list: `example` shows labelled samples, `api` calls `GET /api/v1/contracts`              |
| `VITE_NOTICES_SOURCE`            | `example`               | Contract notice warnings: `example` shows labelled samples, `api` calls `GET /api/v1/notices`              |
| `VITE_USERS_SOURCE`              | `api`                   | Administrator's user list: `example` shows labelled samples, `api` calls `GET /api/v1/users`               |
| `VITE_MONITORING_METRICS_SOURCE` | `example`               | Manager monitoring metrics: `example` shows labelled samples, `api` calls `GET /api/v1/monitoring-metrics` |

`VITE_ERP_SYNC_INTERVAL_MINUTES` must match the back-end scheduler: the header warns when a round is 15 minutes past that interval. Change both together and rebuild the portal. An invalid value in any variable of this table, such as this interval typed in seconds or an invalid URL, makes `pnpm build` fail with `Invalid environment variables`, naming the variable, so it is never published. `pnpm dev` still starts and reports the same error when the page loads.

`VITE_CUSTOMER_LOOKUP_SOURCE` accepts only `example` and `api`. To enable real customer data after the API is deployed and session authentication is ready, set `VITE_CUSTOMER_LOOKUP_SOURCE=api` in the Vercel project (Production) and redeploy; changing a runtime variable alone does not update the browser bundle. The API origin must also be listed in `connect-src` in `vercel.json` (see [Delivery on Vercel](#delivery-on-vercel)).

`VITE_ORDERS_SOURCE` accepts only `api` and `example` and defaults to `api`. On `/pedidos`, customer search follows the orders source for every role, including when the customer setting is `example` and orders use the API. Customer reads in the seller draft creation flow also use the API whenever orders use the API. Sample customers and sample orders appear together only when both settings are `example`; with any other combination, orders use the API; sample drafts are for demonstration and do not survive closing the tab. API mode reads and writes on the server without falling back to samples after an error.

Sending real orders to the ERP from the portal has no portal setting: only the back-end decides. The order detail carries `submissionEnabled` (pta-back PR #46), `true` only while the back-end runs with `ERP_ORDER_WRITES=on`. While it is `false`, or absent on a back-end without that field, `Enviar ao ERP` and `Tentar de novo` do not appear and the draft editor tells sellers that drafts are not sent to DistriLux yet; the customer record and Meus pedidos, which do not carry the field, keep telling sellers so with real orders. To turn sending on, set `ERP_ORDER_WRITES=on` in the back-end service on Railway and restart it; to turn it off, set `off` and restart. The portal needs no redeploy. Sample orders always demonstrate sending, since nothing reaches the server.

`VITE_TRIAGE_SOURCE` accepts only `example` and `api`. Real document triage in Production needs `VITE_TRIAGE_SOURCE=api` in the Vercel project and a redeploy, with the API origin listed in `connect-src` as above.

`VITE_CONTRACTS_SOURCE` accepts only `example` and `api` and defaults to `example`. The contracts route (pta-back S2-15) is on back `develop` (`8223132`), but production has no contracts until the back release is live and the contracts import there prints `Imported N contracts.`. Keep `example` in production until then, then switch it to `api` and redeploy; the API mode never falls back to samples after an error.

`VITE_NOTICES_SOURCE` accepts only `example` and `api` and defaults to `example`. Keep it on `example` until the S3-09 notices route has been merged and deployed, then switch it to `api` only after `VITE_CONTRACTS_SOURCE=api` and the seller's effective customer lookup source is also `api` (`VITE_CUSTOMER_LOOKUP_SOURCE=api` or `VITE_ORDERS_SOURCE=api`, which forces API reads for sellers). Rebuild and redeploy the portal after changing these build-time values. API mode never falls back to sample notices after an error.

`VITE_CHURN_RISK_SOURCE` accepts only `example` and `api` and defaults to `example`. Keep the labelled examples until the S3-01 back branch is merged and deployed. Then set it to `api` and rebuild the portal. API errors never fall back to samples; portfolio access remains enforced by the back end.

`VITE_USERS_SOURCE` accepts only `example` and `api` and defaults to `api`. The route is ADMIN only. Deploy the API with `GET /api/v1/users` before the portal; until then `/usuarios` shows its error state. API mode never falls back to samples.

`VITE_MONITORING_METRICS_SOURCE` accepts only `example` and `api` and defaults to `example`. Keep `example` until the S3-19 metrics route (back #60) is merged and deployed; then set `api` and redeploy. It is separate from `VITE_SALES_DASHBOARD_SOURCE`, so the dashboard and the metrics screen roll out and roll back on their own. API mode never falls back to samples.

Never store secrets in `VITE_*` variables. Private keys, privileged credentials, HTTP-only cookie handling, and other protected behavior belong in the backend.

## API and server state

Create the browser adapter and pass it to feature fetchers:

```ts
import { createBrowserApiClient } from "@/shared/lib/api/client";

const apiClient = createBrowserApiClient({
  getAuthHeaders: async () => ({ Authorization: "Bearer <token>" }),
});
```

The core does not implement login, token storage, refresh, redirects, or toast notifications. Features validate external responses with Zod and may expose TanStack Query options while keeping the API client injectable.

## Commands

| Command                           | Purpose                                                          |
| --------------------------------- | ---------------------------------------------------------------- |
| `pnpm dev`                        | Start Vite on port 5173                                          |
| `pnpm build`                      | Type-check and create `dist`                                     |
| `pnpm preview`                    | Preview `dist` on port 4173                                      |
| `pnpm verify`                     | Type-check, lint, and test                                       |
| `pnpm test:coverage`              | Run coverage gates                                               |
| `pnpm test:e2e`                   | Run Chromium and axe against the production build                |
| `pnpm gen:feature <name>`         | Generate a feature with API, query options, component, and tests |
| `pnpm remove:example`             | Safely remove the marked example feature                         |
| `pnpm init:project --name "Name"` | Customize a repository created from this template                |
| `pnpm skills:sync`                | Regenerate the Claude Code mirror of the CITi agent skills       |

## Agent skills

The CITi workflow skills live in `.agents/skills/citi-*`, which is their only authored copy. Codex reads that directory directly. Claude Code discovers skills only under `.claude/skills/`, so the repository generates a mirror there.

That mirror is generated output and is not committed. `pnpm install` and `pnpm install --frozen-lockfile` produce it through `prepare`, so **a clone where dependencies were never installed shows no CITi skills in Claude Code**. Run `pnpm install`, or `pnpm skills:sync` on its own, and they appear.

Edit the skills in `.agents/skills/`, never in the mirror — `pnpm skills:check` fails when the two diverge.

## Static delivery and Docker

The production build is a static SPA. The included Nginx configuration:

- serves generated assets from `dist`;
- falls back to `index.html` for browser routes;
- caches hashed assets for one year;
- exposes `/health.json` with caching disabled.

`/health.json` only confirms that frontend files are being served. Backend and external dependency health must be monitored by their own services.

```bash
docker build -t vite-boilerplate .
docker run --rm -p 3000:8080 vite-boilerplate
```

Vite embeds the `VITE_*` values in the bundle at build time, so the image receives them as build arguments. Each `ARG` in the `builder` stage defaults to the value the environment schema defaults to, so a build without arguments keeps the local defaults:

```bash
docker build --build-arg VITE_API_URL=https://api.example.com -t vite-boilerplate .
```

The image sends the security headers of `security-headers.conf` on every response. The build writes the origin of `VITE_API_URL` into the policy's `connect-src`, so the two cannot differ. Keep the file in step with `vercel.json`. A remote `http://` address stops the build.

Hosting providers that build this Dockerfile, such as Railway, pass a service variable to the build when it has the same name as the `ARG`. Changing a value requires a new build. A new public variable goes into the environment schema, `.env.example`, and the Dockerfile; `tests/delivery/dockerfile.test.ts` fails when the Dockerfile lacks one.

## Delivery on Vercel

The DistriLux portal runs on Vercel, built from `main` (ADR-0005). The Vercel project uses:

- the Vite preset, Node.js 22.x, `pnpm install --frozen-lockfile`, and `pnpm build`;
- `ENABLE_EXPERIMENTAL_COREPACK=1`, so the build uses the pnpm version pinned in `package.json`;
- the Ignored Build Step "Only build production", so other branches and pull requests do not deploy;
- the `VITE_*` values as project variables. Changing one requires a redeploy.

`vercel.json` holds the SPA rewrite and the response headers:

- a Content Security Policy that runs only the portal's own scripts and styles;
- clickjacking, MIME-sniffing, referrer, opener, and permissions headers;
- the same cache rules as the Nginx image.

`tests/delivery/vercel.test.ts` enforces these headers on every pull request.

The API runs at `https://distrilux-production.up.railway.app`. That origin is both the `VITE_API_URL` project variable and the only external entry of `connect-src` in `vercel.json`. **If the API address changes,** change both in the same release, along with the guard test. Otherwise the browser blocks every API call, and sign-in shows the "unavailable" message.

## Repository setup

Rename the GitHub repository to `vite-boilerplate` after converting or creating it. Then enable template-repository mode and configure branch rules, required CI checks, CodeQL, dependency review, and valid CODEOWNERS for the organization when owner names are known.

See [docs/future-improvements.md](docs/future-improvements.md) for intentionally deferred repository and product decisions.
