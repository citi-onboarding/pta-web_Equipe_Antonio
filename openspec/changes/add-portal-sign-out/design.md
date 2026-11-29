## Context

See `proposal.md` for motivation and `specs/` for the required behavior.

- Base: this change was built on the then-unmerged branch `feat/s1-04-tela-entrar` (created at `30b7ab7`, rebased on 2026-11-28 onto `de2d1fb`), as the S1-07 task authorizes (D6). After S1-04 merged, it was rebased on 2026-11-29 onto `develop` at `1c98a26`.
- S1-04 already delivers the guard the S1-07 card describes: `SessionBoundary` (`src/app/session/session-boundary.tsx`) sends a visitor without a token to `/entrar` and renders the layout only after `GET /api/v1/auth/me` confirms the user; `SessionPage` and `SessionIndex` (`session-route-pages.tsx`) check the role against `navigation.ts` and render `AccessDeniedPage` (`src/app/routes/access-denied-page.tsx`). Every internal page is already a child of `SessionBoundary` in `src/app/router.tsx`.
- The API contract is the merged S1-01 `openapi.json`: `POST /api/v1/auth/logout` (Bearer, no body) answers `204` with an empty body, or `401` `application/problem+json` ("clients should discard the stored token").
- `src/shared/lib/api/create-client.ts` returns `undefined` for an empty body and validates it with the given schema; a non-2xx answer throws `ApiError` with `status`; `RequestOptions.timeoutMs` exists.
- ADR-0002 (`docs/adr/0002-tab-scoped-portal-session.md`): the token lives in `sessionStorage` behind `src/shared/lib/session-token.ts`; the query cache is cleared on every token transition; the token stays out of query keys, URLs, text, and the console.
- `usePortalSession` enables the session query only while a token exists.
- `router.test.tsx` renders `createPortalRoutes(user)` with no `QueryClientProvider` and no client context.

## Goals / Non-Goals

**Goals:**

- `Sair` always leaves the tab without token, cached data, or reachable internal pages.
- Every scenario in `specs/` has an automated test (see the table in the S1-07 prompt, rows T01–T14; T15 is a manual check).

**Non-Goals:**

- Global `401` handling for protected requests other than `GET /api/v1/auth/me` (D4; moved to S1-19).
- Creating `require-role.tsx` or `forbidden-page.tsx` (D1).

## Decisions

1. **D1 — Keep the existing guard and its names.** The task text asks for `src/app/routes/require-role.tsx` and `forbidden-page.tsx`; S1-04 already delivered the same behavior as `SessionBoundary`, `SessionPage`, and `AccessDeniedPage`. S1-07 keeps those files and completes them with copy and tests. Rejected: a second guard layer or renaming files, which would duplicate behavior and churn a branch that is still under review. The pull request states that checklist items 2 and 3 were delivered structurally by S1-04 and that the file names differ from the task text by this decision. **Accepted** on 2026-11-29 by Kaio (PR #6 reviewer) and Antonio (product owner).
2. **D2 — The no-access heading follows the PRD.** PRD US-001 says `Você não tem acesso a esta página`; the earlier `Sem acesso a esta página` came from the S1-02 context. The workspace rule is that the PRD wins. Only the heading changes; the paragraph and the link stay. The change carries a `MODIFIED` delta of the `portal-navigation` requirement, and the same wording in `add-portal-navigation` stays untouched as a historical record.
3. **D3 — Sign-out always ends the session locally.** Cleanup runs in `onSettled`, for success and for every failure. Rejected: keeping the user signed in when the call fails, which would leave a shared computer open exactly when the network is bad. Accepted trade-off: if the request never reached the API, the server session lives until its idle deadline (the API's concern); the person at the computer still sees nothing. Because this establishes a security invariant on top of ADR-0002, it is recorded in ADR-0003, which links ADR-0002 without editing it.
4. **D4 — Global handling of a later `401` is deferred.** ADR-0002 assigns it to S1-07, but the decision for this task is that only sign-out ships. Today the only protected call is `GET /api/v1/auth/me`, whose `401` is already handled in `use-portal-session.ts`. The deferral is recorded here and in `docs/changes/add-portal-sign-out.md` as pending for the first screen with real data. **Scope change accepted** on 2026-11-29 by Kaio (PR #6 reviewer) and Antonio (product owner). **Owner: S1-19** (web), which replaces the sample customer data with the real customer search and record routes and is the first web screen to call a protected endpoint other than `/me`. S1-19 also takes the two review follow-ups listed in the change summary: `queryClient.cancelQueries()` before `clear()`, and whether the unavailable-session screen offers `Sair`.
5. **Cleanup order: token, then cache, then navigation.** `clearSessionToken()` → `queryClient.clear()` → `navigate("/entrar", { replace: true })`. Clearing the token first matters because the session query is enabled only while a token exists, so clearing the cache cannot trigger a new `GET /api/v1/auth/me`. `replace: true` makes the back button land on a page the guard sends to `/entrar` anyway.
6. **Layers.** `logout(client)` lives in `src/features/auth/api/logout.ts` and receives the `ApiClient` by injection (`z.undefined()` validates the empty `204`). The orchestration hook `useSignOut` lives in `src/app/session/use-sign-out.ts`, because it needs the router and the query client, which a feature must not import. It mirrors `use-sign-in.ts`: an in-flight ref blocks a second request, `useMutation` runs the call, and the error is neither caught, rethrown, nor logged.
7. **`AppLayout` stays render-only.** It receives `onSignOut` and `signingOut` as props; `SessionBoundary` calls `useSignOut()` before its early returns and passes them down. `createPortalRoutes(user, onSignOut)` takes the callback as a required parameter, so forgetting it is a type error instead of a `Sair` that does nothing; `router.test.tsx` passes a no-op and keeps rendering without providers. Rejected: calling the hook inside the layout, which would force providers into every layout test and break the single-responsibility rule in `AGENTS.md`.
8. **Pending state with `aria-disabled`.** While signing out, the button reads `Saindo…`, has `aria-disabled="true"` and no native `disabled`, and its handler ignores clicks. This keeps focus on the button and mirrors the sign-in form's `Entrando…` pattern.
9. **Interface.** The button keeps its existing boilerplate classes in `app-layout.tsx` (allowed by `AGENTS.md` until the v2 token migration, which has its own change). The pending label adds no new colors and no opacity: only the text changes to `Saindo…`, on the button's existing text color. No new default-palette classes are introduced. The Consolidation phase reviews the button and the no-access page with `citi-distrilux-design` in light and dark schemes at 390 px and 1280 px.
10. **Archive order.** This change adds requirements to `auth` and modifies one `portal-navigation` requirement that other in-flight changes introduce. It is archived after `add-portal-navigation` and `add-portal-sign-in`, as `add-portal-sign-in/design.md` already records for its own `portal-navigation` delta. `openspec/specs/` is empty today and the deltas validate with `--strict`.
11. **Tests.** The page × role matrix is proved in `navigation.test.ts` against PRD table 4.2 written literally in the test; the existing `navigation.ts` roles are not changed unless that test disagrees, in which case work stops and the finding is reported. Browser tests must not load a new document after `Sair` because `startSignedIn` reseeds the token in every new document.
12. **A rejected session clears the whole cache.** S1-04's `401` path on `GET /api/v1/auth/me` (`use-portal-session.ts`) removed only the session entry, which contradicts ADR-0003's invariant that any path ending a session discards the token and the cached data. It now calls `queryClient.clear()` after `clearSessionToken()`, in the same order as sign-out. Found in the first Gate 2 review and specified in the `auth` requirement "A rejected session leaves no loaded data" after the second (2026-11-29). This strengthens, without editing, ADR-0002 and the `add-portal-sign-in` scenario that discard "the cached session".

## Risks / Trade-offs

- [Cached data of the previous user survives `Sair`] → `queryClient.clear()` in `onSettled`; a test seeds a private query and asserts it is gone, and a second user signs in afterwards.
- [A failing logout call leaves the person signed in] → D3; tests cover `401`, `503`, a network error, and a timeout.
- [A stale cache triggers `GET /api/v1/auth/me` after clearing] → token first, cache second; tests assert no `me` request follows the logout request.
- [The back button reopens an internal page] → `replace` navigation plus the guard; covered at the router level and in the browser.
- [A double click sends two requests] → in-flight ref; covered by a test with a held response.
- [The token leaks] → it travels only in the `Authorization` header of the logout request; no logging of tokens or error bodies.
- [Server session survives when the request never arrives] → accepted by D3, bounded by the API's idle deadline.
- [Merge conflicts when S1-04 changes before it merges] → accepted debt (D6); HEAD is re-checked before starting.
