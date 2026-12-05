---
change_id: add-portal-sign-out
date: 2026-11-27
status: in-progress
owners: [Bruno, Antonio]
tags: [authentication, portal, accessibility]
related_adrs: [ADR-0003]
openspec_change: openspec/changes/archive/2026-12-05-add-portal-sign-out/
---

# S1-07 Portal sign-out and role-guarded pages

## Objective

Let a signed-in user end the portal session with `Sair`, so the next person at the same computer sees nothing, and align the no-access page with PRD US-001. The change builds on S1-04 (merged as `1c98a26`) and the merged S1-01 logout contract.

## Change made

- Added `logout(client)` in `src/features/auth/api/logout.ts`, which posts to `api/v1/auth/logout` and validates the empty `204` body with `z.undefined()`.
- Added `useSignOut` in `src/app/session/use-sign-out.ts`. On success and on every failure it discards the token, clears the query cache and opens `/entrar` replacing the history entry, in that order. An in-flight ref sends one request while a sign-out is pending. The mutation runs with `networkMode: "always"`, because the default `online` mode paused it while the browser reported being offline, and the cleanup never ran. The request waits at most 3 seconds, through an `AbortSignal.timeout` signal, instead of the client's 10-second default, so a slow API cannot keep the token and the data in the tab while the person walks away. See ADR-0003.
- `AppLayout` stays render-only and receives `onSignOut` and `signingOut` as props. `SessionBoundary` wires the hook. While pending, `Sair` reads `Saindo…` with `aria-disabled="true"` and no native `disabled`. The unavailable-session screen offers `Sair` next to `Tentar de novo`, with the same hook and the same pending state.
- `router.tsx` exports `portalRoutes`, the route tree `createBrowserRouter` receives, and `router.test.tsx` mounts it with the real providers and a confirmed session. The test-only `createPortalRoutes` was removed.
- A rejected session (`401` on `GET /api/v1/auth/me`) now clears the whole query cache, not only the session entry, in the same order as sign-out (token, then cache, then navigation). Found in review: the S1-04 path only removed `["auth","session"]`, which contradicted the invariant of ADR-0003. Specified in the `auth` requirement "A rejected session leaves no loaded data" after Gate 2 round 1 (2026-11-29).
- The no-access heading is now `Você não tem acesso a esta página` (PRD US-001). The paragraph and the link are unchanged.
- The page × role matrix in `navigation.ts` is proved against PRD tables 4.2 and 10.1 by a test written out from the tables. No role mapping changed.
- **File names (D1):** the task text asks for `require-role.tsx` and `forbidden-page.tsx`. S1-04 already delivered that behavior as `SessionBoundary`, `SessionPage` and `AccessDeniedPage`, so checklist items 2 and 3 were delivered structurally by S1-04 and completed here with copy and tests. The file names differ from the task text by decision, accepted on 2026-11-29 by Kaio (PR #6 reviewer) and Antonio (product owner).
- `Sair` ends the other portal tabs of the same user in the same browser through a `BroadcastChannel` (`session-broadcast.ts`), with only the user id in the message; a duplicated tab leaves as soon as its own sign-out request ends, within 3 seconds, and another user's tab stays. The session query asks the API again when a tab comes back after one minute. Decided by Antonio on 2026-11-29 (design D13, ADR-0003).
- Browser tests: the e2e auth mock answers logout with `204`, and `recordLogout` records the `Authorization` header and can simulate other statuses.

## Resulting behavior

- Selecting `Sair` sends one logout request with the tab token, then the token is gone, cached data is removed and `/entrar` opens with `Entrar no portal`.
- A `401`, a server error, a network failure, a timeout or a browser that reports being offline ends the session in the same way, with no error message. When the API does not answer, the session ends after at most 3 seconds.
- When the API cannot confirm the session, `Sair` on the unavailable-session screen ends it too, even if the logout call fails.
- While pending, `Sair` reads `Saindo…`, is marked unavailable to assistive technology and keeps keyboard focus; a second activation sends no second request.
- After sign-out, the back button and every internal address (`/` and the ten destinations) lead to `/entrar`, with no `GET /api/v1/auth/me` request.
- A seller signing in after a manager on the same tab sees only the seller's e-mail, menu and data.
- A signed-in seller opening `/painel` sees `Você não tem acesso a esta página` with the seller menu and a link to `/clientes`; a manager opens the `Painel` normally.

## Impact

- **Routes and navigation:** no new route. The no-access heading changes. The `Sair` control is now active for every role.
- **API:** consumes the merged S1-01 `POST /api/v1/auth/logout` without changes. No new environment variable, dependency or secret.
- **Security:** token and cache are discarded on every sign-out; the logout waits at most 3 s; the cross-tab message carries only the user id (ADR-0003). Trade-off accepted in ADR-0003: if the request never reaches the API, the server session lives until its idle deadline.
- **Compatibility:** `AppLayout` has two new required props; `SessionBoundary` is its only caller. The `add-portal-navigation` change still carries the old heading in its scenarios, and this change's `portal-navigation` delta must be archived after it and after `add-portal-sign-in`.
- **Branch:** created from `feat/s1-04-tela-entrar` at `30b7ab7`, rebased on 2026-11-28 onto its newer head `de2d1fb` and, after S1-04 merged (squash `1c98a26`), rebased onto `develop` with `git rebase --onto origin/develop de2d1fb`. Only `3e7f7c4` stopped: in `use-portal-session.ts` the whole-cache `queryClient.clear()` of this change was kept and the unused `sessionQueryKey` import dropped, with S1-04's `rechecking` state untouched; in `session-cache.test.tsx` both assertions were kept (the session under `sessionQueryKey` and `["private", "orders"]` gone). `session-boundary.tsx` and `providers.test.tsx` merged by themselves.
- **Pending work (D4):** global handling of a `401` on protected requests other than `GET /api/v1/auth/me` is not part of this change. ADR-0002 assigned it to S1-07; the decision for this task is that only sign-out ships. This scope change was accepted on 2026-11-29 by Kaio (PR #6 reviewer) and Antonio (product owner), and the work moves to **S1-19** (web), the first screen that loads real protected data (customer search and record), preserving ADR-0003. S1-19 also checks that no mounted component recreates a protected query after `clear()`. `queryClient.cancelQueries()` before `clear()` is not needed: in TanStack Query 5.107, `clear()` already cancels running queries. `Sair` on the unavailable-session screen was done in this change.

## Validations executed

Node.js 22.23.5. `pnpm` is not on this machine's PATH, so every command ran through `npx -y pnpm@12.5.1`. Vitest ran with `--maxWorkers=2`.

- `pnpm format:check`: `All matched files use Prettier code style!`
- `pnpm typecheck`: `tsc --noEmit` exited 0.
- `pnpm lint`: `eslint .` exited 0.
- `pnpm verify` as a whole, with `VITEST_MAX_WORKERS=2` (typecheck, lint, test, spec:validate and skills:check chained): exit 0; `Test Files 32 passed (32)`, `Tests 240 passed (240)`, `Totals: 4 passed, 0 failed (4 items)`, 17 mirrored skills and 6 `openspec-*` skills.
- `pnpm spec:validate`: `Totals: 4 passed, 0 failed (4 items)`.
- `pnpm skills:check`: 17 skills mirrored (8 `citi-*`), 6 `openspec-*` skills in both targets.
- `pnpm test:coverage --maxWorkers=2`: 32 files and 240 tests passed; statements 96.78%, branches 90.69%, functions 95.28%, lines 96.73%.
- `pnpm build`: 215 modules transformed, `built in 316ms`.
- `pnpm exec openspec validate add-portal-sign-out --strict --no-interactive`: `Change 'add-portal-sign-out' is valid`.
- `pnpm test:e2e` (Playwright, Chromium 1255, API answered by `page.route`): `43 passed (31.7s)`.
- Light and dark screenshots at 390 px and 1280 px for the `Sair` control and the no-access page are in `docs/changes/screenshots/add-portal-sign-out/`. Axe (WCAG 2.0/2.1 A and AA) reported no violation in any of the eight cases.
- Manual check with one seeded user per role against the local API (T15): **reported as working by the person who ran it on 2026-11-27**. For each of the four roles, the allowed pages opened and the restricted addresses typed in the address bar showed the no-access page. `Sair` ended the session. Replaying the old token on `GET /api/v1/auth/me` with an HTTP client after sign-out answered `401`, which is the server-side proof that the session was revoked. No per-scenario output or screenshot was shared, and the agent did not run this check (the agent never runs commands that reference `pta-back`). This report is separate from the e2e tests with an intercepted API. No token or password is recorded here.
- Review fixes of PR #6, on 2026-11-29 with pnpm 12.5.1 and Node.js 24.12.0, after the rebase onto `develop`: `pnpm format:check` reported `All matched files use Prettier code style!`; `pnpm verify` passed with `Test Files 33 passed (33)`, `Tests 260 passed (260)` and OpenSpec `Totals: 4 passed, 0 failed (4 items)`; `pnpm test:coverage` reported 97.50% lines, 97.53% statements, 92.81% branches and 95.41% functions; `pnpm build` transformed 217 modules; `CI=1 pnpm test:e2e` reported `47 passed`. Each new test failed before its fix for the expected reason. With the in-flight check of `use-sign-out.ts` removed on purpose, the same-tick double-click test failed with `['logout', 'logout']`. With `Sair` disconnected in `SessionBoundary`, the four `signs $role out from Sair` router tests failed; without the `errorElement` of `/entrar` in `portalRoutes`, the S1-04 error page test failed. With the sign-out limit set back to 10 seconds, the 3-second test failed. Without `queryClient.clear()` in `use-sign-out.ts`, 16 of the 22 tests in `session-sign-out.test.tsx` failed (count of 2026-11-29, after the tab tests), so the second review suggestion on PR #5 (a test that fails without that `clear()`) is already met.
- Final merge of Bruno's rejected-session commits, the review fixes and sign-out across tabs, on 2026-11-29 with pnpm 12.5.1 and Node.js 24.12.0, on top of `05994b7`: `pnpm format:check` reported `All matched files use Prettier code style!`; `VITEST_MAX_WORKERS=2 pnpm verify` passed with `Test Files 33 passed (33)`, `Tests 269 passed (269)` and OpenSpec `Totals: 4 passed, 0 failed (4 items)`; `pnpm test:coverage` reported 97.13% lines, 96.91% statements, 92.64% branches and 94.95% functions; `pnpm build` transformed 218 modules; `openspec validate add-portal-sign-out --strict` passed; `CI=1 pnpm test:e2e` reported `48 passed`. The new test for an API failure when a tab comes back failed when `use-portal-session.ts` treated any error status as a rejected session.
- T15, local API check, run on 2026-11-29 for Antonio by Claude Code in Chrome 158, against a disposable database seeded from `pta-back` `develop` `361680f`, with the portal on `0bff460`, one tab per role: SELLER opens `/clientes`, `/contratos` shows "Você não tem acesso a esta página", `Sair` opens `/entrar` without the e-mail, and the old token gets `401` on `GET /api/v1/auth/me`; MANAGER opens `/painel`, `/usuarios` denied, same `Sair` result and `401`; FINANCE opens `/painel`, `/triagem` denied, same result and `401`; ADMIN opens `/usuarios`, `/clientes` denied, same result and `401`. Tabs: `Sair` in a manager tab sent a copy of that tab (same token, as a duplicated tab) and another manager tab with its own session to `/entrar`; the seller's tab kept `/clientes` and its session. Offline (`fetch` failing and the browser reported offline): `Sair` opened `/entrar` and cleared the tab. No credentials or tokens are recorded.

## Related artifacts

- Proposal: [`openspec/changes/archive/2026-12-05-add-portal-sign-out/proposal.md`](../../openspec/changes/archive/2026-12-05-add-portal-sign-out/proposal.md)
- Specifications: [`auth`](../../openspec/changes/archive/2026-12-05-add-portal-sign-out/specs/auth/spec.md) and [`portal-navigation`](../../openspec/changes/archive/2026-12-05-add-portal-sign-out/specs/portal-navigation/spec.md)
- Design: [`openspec/changes/archive/2026-12-05-add-portal-sign-out/design.md`](../../openspec/changes/archive/2026-12-05-add-portal-sign-out/design.md)
- Tasks: [`openspec/changes/archive/2026-12-05-add-portal-sign-out/tasks.md`](../../openspec/changes/archive/2026-12-05-add-portal-sign-out/tasks.md)
- ADRs: [ADR-0003](../adr/0003-sign-out-always-ends-the-browser-session.md), building on [ADR-0002](../adr/0002-tab-scoped-portal-session.md)
- Related changes: [S1-04 Portal sign-in](add-portal-sign-in.md)
- Unavailable session with `Sair`: [390 px light](screenshots/add-portal-sign-out/unavailable-390-light.png), [390 px dark](screenshots/add-portal-sign-out/unavailable-390-dark.png), [1280 px light](screenshots/add-portal-sign-out/unavailable-1280-light.png) and [1280 px dark](screenshots/add-portal-sign-out/unavailable-1280-dark.png)

## Usage

Select `Sair` in the portal header. For local review, run the API with the S1-06 seeded users, sign in at `/entrar` with each role and sign out.

## Implementation notes

- ADR evaluation: ADR-0003 was created. The trigger that fired is the security invariant: any path that ends a session must discard the token and the cached data, even when the API call fails. The alternatives and the accepted trade-off are in the ADR.
- Browser tests must not load a new document after `Sair`, because the `startSignedIn` helper seeds the token again in every new document.
