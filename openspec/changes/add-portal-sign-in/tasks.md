## 1. SDD

- [x] 1.1 Confirm the specs and design against the task card, the merged S1-01 contract, and the S1-04/S1-07 boundary; record the Gate 1 verdict of the execution prompt before any Red.
- [x] 1.2 Run `pnpm exec openspec validate add-portal-sign-in --strict`.

## 2. Red (the developer writes the tests first; one slice at a time, with confirmation before each phase)

- [x] 2.1 Slice A — session token: tests for storing, reading, and clearing the tab token and for the Bearer header (present with a token, absent without one).
- [x] 2.2 Slice B — contract: tests for the sign-in and current-user schemas (valid body, empty token, unknown role, missing user field, non-JSON), a test in `src/app` that the schema roles equal the `PortalRole` values, a test for classifying a failed sign-in (401, 429, other status, contract, network, timeout), and for `login` and `get-session` requesting `api/v1/auth/login` and `api/v1/auth/me` on the API origin through an injected client, with MSW answering at the HTTP boundary.
- [x] 2.3 Slice C — session query: tests for the stable key, the Bearer header on `me`, and no retry after a 401.
- [x] 2.4 Slice D — sign-in form (rendering only, with a spy `onSubmit` and the `pending` state and message given as props): tests for labelled fields, masked password, keyboard order, Enter submits, required-field and e-mail-format messages tied to their fields, `aria-invalid` on failing fields and focus on the first one (including password-only missing), `noValidate` and autocomplete attributes, trimmed e-mail, `Entrando…` shown with `aria-disabled` and without the `disabled` attribute while pending, and the heading `Entrar no portal` with the prototype instruction.
- [x] 2.5 Slice E — sign-in page and session routing, in `src/app` with the real hooks and MSW: tests for each error message (401, 429, 400, 503, network, timeout, contract) with e-mail kept and password cleared, a single request on repeated submission, each role landing on its page with the e-mail in the header, no token kept after any failure, no `Authorization` header on sign-in with a stale token, a visitor redirected to `/entrar` without a `me` request, a 401 on `me` clearing the token and redirecting, the loading state as a `status` region reading `Carregando…` while `me` is pending on an internal page and on `/entrar`, a failed sign-in discarding an earlier token (D14), the unavailable state with `Tentar de novo` for each of the five failures, `/entrar` with a token showing the form and keeping it for each of the five failures, reload keeping the session, a signed-in user leaving `/entrar`, `/entrar` without the menu and `Sair`, no token and still `/entrar` after every failure, a new submission after a 503, a seller seeing the no-access page on `/painel` and `/contratos`, the token and the password absent from the console and the password absent from the address, no API `detail`, `requestId`, or stack on the page, and a second user replacing the first without leftover data.
- [x] 2.6 Slice F — browser: Playwright + axe tests for `/entrar` and for the unavailable session state at 390 px and desktop in light and dark schemes, sign-in per role, the wrong-credentials and too-many-attempts messages, focus on the error message, visible focus on each control, `Entrando…`, error, and success at 390 px and once at desktop width, `/entrar` opened directly and reloaded, 200% zoom, and a new browser context starting without a session, with the API answered by `page.route` (the `me` answers 200 only to the right Bearer token), a stale-token case asserting the sign-in request carries no `authorization` header; update the existing navigation, drawer, and no-access browser tests to start from a signed-in tab.
- [x] 2.7 Add the literal-color guard test for `src/features/auth/`, `src/app/session/`, and `src/app/routes/login-page.tsx`.
- [x] 2.8 Record each failing assertion (behavior, not import or environment errors) in the evidence before the matching Green.

## 3. Green

- [x] 3.1 After confirmation, implement the minimal code for each slice in order (A → F) and rerun the narrowest tests after each one.
- [x] 3.2 Remove the development preview profile files, selector, and browser test, and the development preview Playwright project and its dev server; update `src/app/providers.test.tsx` so it no longer expects the selector and starts at `/entrar` without a session.
- [x] 3.3 Record the passing output of each slice.

## 4. Refactor

- [x] 4.1 After confirmation, remove duplication between the sign-in page and the session boundary and keep every slice green.
- [x] 4.2 Rerun the affected tests and record the output.

## 5. Consolidation

- [x] 5.1 Compare the sign-in page with the prototype's sign-in screen (labels and copy) and review it with `citi-distrilux-design` in light and dark color schemes at 390 px and desktop; confirm the new page and the session states use only `background`, `foreground`, and `currentColor` (no default-palette class), list the boilerplate classes that remain only in existing files this change touches (such as `app-layout.tsx`), the font and radius still coming from the boilerplate, and any check not run.
- [x] 5.2 Sign in against the local API with the seeded S1-06 users of each role and record the evidence (replaces the mock, task checklist item 7). Run on 2026-11-27 against pta-back `292e702` with the S1-06 seed; per-scenario results are in `docs/changes/add-portal-sign-in.md` under "Validations executed".
- [x] 5.3 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build`, `pnpm test:e2e`, and `pnpm exec openspec validate add-portal-sign-in --strict`; record each result line.
- [x] 5.4 Write `docs/changes/add-portal-sign-in.md` from `docs/templates/change.md` (including how to review locally by signing in with the seeded users instead of the removed preview selector, and the 640 px viewport used as the 200% zoom equivalent) and an ADR for the tab-scoped session token from `docs/templates/adr.md`.
- [x] 5.5 Record the Gate 2 verdict and prepare the pull request `S1-04 · Tela Entrar do portal (web)` against `develop`, linking the API pull request (pta-back #1). Gate 2 verdict, 2026-11-29: PASSED. A new independent agent, without this session's history, rechecked the final diff of the second review round (head `304d7d9`) against the specs, this task list, and both reviews of PR #5. It removed five fixes on purpose and saw their tests fail: the storage try/catch, `rechecking` (the `isPending`-only variant failed too), `networkMode: "always"`, the body in `ApiContractError`, and the `/entrar` `errorElement` with `reloadDocument`. It reran every gate with the same results recorded in `docs/changes/add-portal-sign-in.md`, and found no blocking or medium finding. The earlier NOT PASSED (2026-11-27) lacked the local-API evidence and Bruno's contract confirmation; both are now recorded (the per-scenario table under "Validations executed" and Bruno's first review). The Railway `VITE_API_URL` and the API `CORS_ORIGINS` are checked at deployment (decided by Antonio on 2026-11-29).

## 6. Review follow-up (pull request #5)

- [x] 6.1 Specify that a background re-check of a confirmed session keeps the open page, that only a 401 from it ends the session, that the unavailable state is a focused level-1 heading inside an alert region, and that `Entrar` stands out as the primary action; run `openspec validate add-portal-sign-in --strict`.
- [x] 6.2 Red: component tests keeping a typed value through a re-check caused by a broad invalidation and by a reconnection, through a re-check failing with a 5xx, and ending the session on a 401; the cached-user test updated to the new behavior; the unavailable-state focus and alert test; browser tests for the filled `Entrar` button in light and dark schemes and the focused unavailable heading. Record each failing assertion.
- [x] 6.3 Green: render the confirmed user whenever session data exists, show the loading state only before the first confirmation or during a retry without data, render the unavailable heading with focus inside an alert region, and fill the `Entrar` button with the foreground token. Rerun the affected gates.

## 7. Review fixes

- [x] 7.1 Read no token, clear nothing, and throw `SessionStorageUnavailableError` on a failed write when the browser blocks site data (decision 10); cover it with a `SecurityError` on `window.sessionStorage` in `session-token.test.ts` and in `providers.test.tsx` (`/` and `/entrar` open the form; a successful sign-in shows the unavailable message).
- [x] 7.2 Give `/entrar` the `RouteErrorPage` as its `errorElement`, translate the page to Brazilian Portuguese without the server's status text, and make `Voltar ao início` reload the document (decision 12); cover it in `route-error-page.test.tsx` and `router.test.tsx`.
- [x] 7.3 Report `loading` only while the session has never answered and `rechecking` for a later request without data, so `/entrar` keeps the form and what was typed when the connection returns (decision 5); cover it in `login-page.test.tsx`, and the loading state during `Tentar de novo` in `providers.test.tsx`.
- [x] 7.4 Drop the response body from `ApiContractError` (decision 11); cover a sign-in answer with an unknown role whose error, serialized whole, does not contain the token in `login.test.ts`.
- [x] 7.5 Export `sessionQueryKey` and use it in the hooks and tests instead of the literal key.
- [x] 7.6 Cover `usePortalClients` used outside its provider in `portal-clients.test.ts`.
- [x] 7.7 Show the brand guide's logo above `Entrar no portal` in a `<picture>` switched by `prefers-color-scheme` (decision 13); cover it in `sign-in-form.test.tsx` and, in light and dark schemes with axe, in `e2e/sign-in.spec.ts`.
- [x] 7.8 Run the sign-in mutation with `networkMode: "always"` (decision 14); cover it with `onlineManager.setOnline(false)` in `login-page.test.tsx`.
- [x] 7.9 Record the `[task:SX-YY]` rule for commits and squash merge titles in `CONTRIBUTING.md`.
- [x] 7.10 Add the scenarios of 7.1–7.4, 7.7 and 7.8 to `specs/auth/spec.md` and update `design.md` and `docs/changes/add-portal-sign-in.md`; run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build`, and `pnpm test:e2e`.
