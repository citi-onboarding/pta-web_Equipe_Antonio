---
change_id: add-portal-sign-in
date: 2026-11-27
status: in-progress
owners: [Kaio]
tags: [authentication, portal, accessibility]
related_adrs: [ADR-0002]
openspec_change: openspec/changes/archive/2026-12-05-add-portal-sign-in/
---

# S1-04 Portal sign-in

## Objective

Replace the development preview identity with an API-confirmed portal session so each staff member reaches the pages of their role. The change consumes the merged S1-01 sign-in and current-user contract.

## Change made

- Added a labelled sign-in form at `/entrar`, outside the portal layout. Zod validates input and API responses. Error messages distinguish rejected credentials, throttling and service unavailability without showing API details. The task card asked for a single wrong-credentials message; Antônio, the project manager, approved the throttling and unavailability messages on 2026-11-27.
- Added separate public and protected API clients, a tab-scoped token helper, a session query and a boundary for internal routes. The clients are created once per `AppProviders` mount; creating them at module load captured the pre-MSW `fetch` in tests.
- The router now uses the confirmed role for the landing page, menu and no-access page. The header displays the API e-mail. The development preview selector, profile files, browser test and Playwright project were removed.
- The session query key omits the token so it never enters query tooling, and it is exported once as `sessionQueryKey` so the hooks and tests never retype it. Sign-in clears the previous cache before seeding the new user; a 401 removes the token and cached session. The session hook reports `loading` while the session has never answered (`isFetched` is false), `rechecking` while a later request runs without confirmed data (`/entrar` keeps the form, and internal pages show `Carregando…` during `Tentar de novo`), and `unavailable` after a failure. `isPending` alone is not enough: TanStack Query 5.107 puts a query without data back in `pending` on every refetch, so a reconnection would look like the first confirmation. A later background re-check of a confirmed session keeps the page mounted, including what the user typed, and only a 401 ends the session (review of PR #5).
- A failed sign-in also clears the query cache when discarding an earlier token, so cached session or private data cannot remain after that transition.
- Second review round of PR #5:
  - the token helper survives blocked storage: reading gives no token, clearing does nothing, and a write the tab cannot keep throws `SessionStorageUnavailableError`, which the sign-in shows as the unavailable message;
  - `ApiContractError` no longer keeps the response body;
  - `/entrar` has the router error page, now in Brazilian Portuguese, whose `Voltar ao início` link reloads the document;
  - the sign-in mutation runs with `networkMode: "always"`;
  - the sign-in page shows the DistriLux logo.
- Added unit, component, browser and literal-color guard tests. Browser tests answer the S1-01 contract at the network boundary and require the correct Bearer token on `/me`.

## Resulting behavior

- A visitor opening an internal address reaches `/entrar` without a protected request. A signed-in user opening `/entrar` reaches the role's landing page.
- A successful sign-in stores the token for the tab, opens the role's page and shows the user's e-mail and menu. A reload confirms the session with `/me`.
- A rejected token is discarded. A temporary `/me` failure keeps the token and offers a retry on internal pages, with the message as a focused level-1 heading inside an alert region; on `/entrar` it leaves the form available.
- A background re-check of a confirmed session never replaces the open page with the loading or unavailable state; a 401 from it still opens `/entrar`.
- The form announces progress and errors, keeps keyboard focus, prevents duplicate submission, clears the password after failure and never places credentials or tokens in the address, page or observed console calls.
- A second user replaces the first user's cache, header and menu. A seller opening a manager destination sees the no-access page.
- On `/entrar`, a reconnection that re-checks an unconfirmed token keeps the form and what was typed.
- When the browser blocks site data, `/` and `/entrar` open the sign-in form without requesting `/me`; a sign-in whose token the tab cannot keep stays on `/entrar` with the unavailable message.
- With the browser offline, sign-in fails at once with the unavailable message, and nothing is sent by itself when the connection returns.
- If `/entrar` fails to render, the portal shows `Não foi possível abrir esta página`, and `Voltar ao início` reloads the portal.

## Impact

- **Routes and navigation:** `/entrar` is public; internal routes depend on a confirmed session. The old development preview selector is gone.
- **API:** consumes `POST /api/v1/auth/login` and `GET /api/v1/auth/me` on the configured API origin. No API contract or backend code changed.
- **Security:** tokens live in `sessionStorage`, are sent only by the protected client and are excluded from query keys, logs and URLs. Server authorization remains authoritative; menu filtering is presentation. A contract error keeps the status, the address and the issues Zod reports, without the response body, so a sign-in answer with an unknown role no longer carries the token inside the error.
- **Compatibility:** existing tabs without a token open `/entrar` after deployment. Local review now requires the S1-06 seeded users. Logout, global 401 handling and session expiry while a page is open remain S1-07.
- **Visual:** the new screens use only the existing `background` and `foreground` tokens and `currentColor`; the literal-color guard covers them. The prototype's heading, instruction and field/button labels match. The `Entrar` button is filled with the `foreground` color and uses the `background` color for its text, so the primary action stands out from the fields in both schemes. Above the heading, the page shows the brand guide's logo as an image (`distrilux-logo.svg` in the light scheme and `distrilux-logo-escuro.svg` in the dark one, chosen by a `<source>` with `prefers-color-scheme`), named `DistriLux, materiais elétricos`, at 291 × 64. The shared `Logo` component, the truck scene, the animation, the fonts and the v2 palette arrive with the token migration. Arial, the default radius and existing `zinc`/`blue` classes in the pre-existing layout remain from the boilerplate. Screenshots at 390 px and desktop in light and dark schemes were reviewed; axe reported no WCAG 2.1 A/AA violations.

## Validations executed

Node.js 22.23.2 ran the installed local binaries directly because Corepack could not download pnpm 12.5.1 (`ENOTFOUND registry.npmjs.org`). The direct commands are equivalent to the repository scripts:

- `prettier --check .` (format gate): `All matched files use Prettier code style!`
- `tsc --noEmit`, `eslint .`, `vitest run --reporter=dot`, `openspec validate --all --strict --no-interactive`, and `node scripts/check-agent-skills.mjs` (verify gate): types and lint exited 0; `Test Files 30 passed (30)`, `Tests 203 passed (203)`; OpenSpec `Totals: 3 passed, 0 failed (3 items)`; skills check passed for 18 mirrored and 6 OpenSpec skills.
- `tsc --noEmit` and `vite build` (build gate): 213 modules transformed; `built in 551ms`.
- `vitest run --coverage --reporter=dot` (coverage gate): 30 files and 203 tests passed; 96.88% lines, 96.93% statements, 90.85% branches and 95.04% functions.
- `playwright test --config playwright.local.config.ts --reporter=list` (E2E gate, temporary local configuration for installed Chromium 1248): `27 passed (34.6s)`, after the pull request #5 review fixes. The two new browser checks (filled `Entrar` button, focused unavailable heading) failed against the previous build before the fix. The temporary configuration is excluded from the change.
- `openspec validate add-portal-sign-in --strict`: `Change 'add-portal-sign-in' is valid`.
- Second review round of PR #5, on 2026-11-29 with pnpm 12.5.1 and Node.js 24.12.0: `pnpm format:check` reported `All matched files use Prettier code style!`; `pnpm verify` passed with `Test Files 31 passed (31)`, `Tests 219 passed (219)` and OpenSpec `Totals: 3 passed, 0 failed (3 items)`; `pnpm test:coverage` reported 97.34% lines, 97.39% statements, 92.16% branches and 95.23% functions; `pnpm build` transformed 215 modules; `CI=1 pnpm test:e2e` reported `29 passed`, including the two logo checks with axe in both schemes. Each new test failed before its fix for the expected reason; the variant of the session hook that used `isPending` alone was tried and the reconnection test kept failing.
- Sign-in against the real local API (pta-back `origin/develop` at `292e702`, PostgreSQL 17 in Docker, migrations applied, S1-06 seed with a private password) on 2026-11-27, driven in Chromium against a web build with `VITE_API_URL=http://127.0.0.1:3001`; no request was intercepted:

  | Scenario                             | Login HTTP | Page after sign-in | Header e-mail | Menu (1280 px)                                                   | After reload                                                                        |
  | ------------------------------------ | ---------- | ------------------ | ------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
  | SELLER                               | 200        | `/clientes`        | yes           | Clientes, Meus pedidos, Triagem, Clientes em risco               | `/clientes`, e-mail kept                                                            |
  | MANAGER (e-mail typed with capitals) | 200        | `/painel`          | yes           | Clientes, Pedidos, Triagem, Painel, Clientes em risco, Contratos | `/painel`, e-mail kept                                                              |
  | FINANCE                              | 200        | `/painel`          | yes           | Clientes, Pedidos, Painel, Fila do financeiro                    | `/painel`, e-mail kept                                                              |
  | ADMIN                                | 200        | `/usuarios`        | yes           | Usuários, Carga do histórico, Sincronização                      | `/usuarios`, e-mail kept                                                            |
  | Wrong password / unknown e-mail      | 401 / 401  | stays on `/entrar` | —             | —                                                                | focused alert `E-mail ou senha incorretos`, e-mail kept, password cleared, no token |
  | SELLER types `/contratos`            | —          | `/contratos`       | —             | —                                                                | `Sem acesso a esta página`                                                          |

  No sign-in request carried an `Authorization` header; each reload sent one `/me` request with a Bearer token.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-add-portal-sign-in/proposal.md)
- [Authentication specification](../../openspec/changes/archive/2026-12-05-add-portal-sign-in/specs/auth/spec.md)
- [Portal navigation delta](../../openspec/changes/archive/2026-12-05-add-portal-sign-in/specs/portal-navigation/spec.md)
- [Design](../../openspec/changes/archive/2026-12-05-add-portal-sign-in/design.md)
- [Implementation tasks](../../openspec/changes/archive/2026-12-05-add-portal-sign-in/tasks.md)
- [ADR-0002: tab-scoped portal session](../adr/0002-tab-scoped-portal-session.md)
- [S1-01 API pull request](https://github.com/citi-onboarding/pta-back_Equipe-Antonio/pull/1)
- [Sign-in error at 390 px, light](screenshots/add-portal-sign-in/wrong-password-light.png) and [dark](screenshots/add-portal-sign-in/wrong-password-dark.png)
- [Unavailable session at 390 px, light](screenshots/add-portal-sign-in/unavailable-390-light.png) and [dark](screenshots/add-portal-sign-in/unavailable-390-dark.png)
- [Manager landing page](screenshots/add-portal-sign-in/manager-home.png)
- Real local API at 390 px: [manager landing page](screenshots/add-portal-sign-in/manager-real-api-390.png) and [wrong password](screenshots/add-portal-sign-in/wrong-password-real-api-390.png)
- Sign-in logo at 390 px, [light](screenshots/add-portal-sign-in/sign-in-logo-390-light.png) and [dark](screenshots/add-portal-sign-in/sign-in-logo-390-dark.png)

## Usage

For a local review, start the S1-06 seeded API with `CORS_ORIGINS=http://localhost:5173`, set `VITE_API_URL` to the API **origin** without `/api/v1`, and run the web development server on port 5173. Open `/entrar` and sign in as each seeded role. The development profile selector no longer exists. The earlier preview instructions in `docs/changes/add-portal-navigation.md` are superseded by this flow. The 640 px E2E viewport approximates a 1280 px display at 200% zoom.

## Implementation notes

- The deployed Railway `VITE_API_URL` value still needs confirmation that it contains only the API origin. Kaio could not inspect it on 2026-11-27 and authorized opening the pull request with this check pending. Antônio, the manager, owns the check before merge/deployment. The value has not been observed; a value already ending in `/api/v1` would duplicate the path prefix.
- The current no-access heading is "Sem acesso a esta página" from S1-02; the PRD says "Você não tem acesso a esta página". The wording remains for team confirmation.
- The PRD states an eight-hour session, while the merged API defaults to a configurable two-hour idle deadline. Decided on 2026-11-27, as relayed by Kaio from Antônio: acceptance testing keeps the API's two-hour deadline. The web does not set the deadline; it only reacts to a rejected session.
