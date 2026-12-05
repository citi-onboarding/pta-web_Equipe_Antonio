## 1. SDD

- [x] 1.1 Confirm the specs and design against the S1-07 task card, the approved execution prompt, PRD US-001 and table 4.2, and the merged S1-01 logout contract.
- [x] 1.2 Run `pnpm exec openspec validate add-portal-sign-out --strict --no-interactive`.

## 2. Red (the developer writes the tests first; one slice at a time, with confirmation before each phase)

- [x] 2.1 Slice i — matrix and copy: write the page × role matrix test in `src/app/navigation.test.ts` against PRD table 4.2 (T09), and update `router.test.tsx` and `providers.test.tsx` to expect the heading `Você não tem acesso a esta página`, the paragraph, and the link for each existing restricted case (T08). Run them and see the copy tests fail.
- [x] 2.2 Slice ii — logout call: write `src/features/auth/__tests__/logout.test.ts` for `204` with an empty body (one `POST` with the Bearer header and no body, resolves to `undefined`) and for `401` and `503` (rejects with `ApiError` and its status) (T01).
- [x] 2.3 Slice iii — layout props: write `router.test.tsx` cases where `Sair` is enabled and labelled `Sair` for every role and calls `onSignOut` once on click (T11).
- [x] 2.4 Slice iv — sign-out flow: write `src/app/session/session-sign-out.test.tsx` with MSW and a memory router for `204`, `401`, `503`, a network error, and a timeout leaving the same final state (T02–T04), one request on a double click with `Saindo…` and `aria-disabled` (T05), back after sign-out (T06), and a second user after sign-out (T07).
- [x] 2.5 Slice v — guard coverage: write the test that each of the ten internal paths and `/` open `/entrar` without a session and without any `me` request (T10).
- [x] 2.6 Slice vi — browser: extend `e2e/auth-session.ts` with a logout mock, write `e2e/sign-out.spec.ts` (T12, T13) and update `e2e/access-denied.spec.ts` (T14), including axe checks and screenshots at 390 px and 1280 px in light and dark schemes.

## 3. Green

- [x] 3.1 Change the heading in `src/app/routes/access-denied-page.tsx`.
- [x] 3.2 Add `src/features/auth/api/logout.ts`.
- [x] 3.3 Add `onSignOut` and `signingOut` props to `AppLayout`, enable the button, and pass them through `createPortalRoutes` (replaced by the production `portalRoutes` in 6.6).
- [x] 3.4 Add `src/app/session/use-sign-out.ts` and wire it in `SessionBoundary`.
- [x] 3.5 Run each slice's tests after its code and keep the guard tests (T10) green.

## 4. Refactor

- [x] 4.1 Remove duplication between `use-sign-in.ts` and `use-sign-out.ts` only if both stay simple, keep all tests green, and keep layer boundaries (`src/app → src/features → src/shared`).

## 5. Consolidation

- [x] 5.1 Review the `Sair` button and the no-access page with `citi-distrilux-design web` in light and dark schemes at 390 px and 1280 px, and copy the screenshots to `docs/changes/screenshots/add-portal-sign-out/`.
- [x] 5.2 Ask the user to run the manual check against the local API with one seeded user per role (T15) and record the outcome without tokens.
- [x] 5.3 Run `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, the full unit suite with `--maxWorkers=2`, `pnpm spec:validate`, `pnpm skills:check`, `pnpm test:coverage`, `pnpm build`, `pnpm test:e2e`, and `pnpm exec openspec validate add-portal-sign-out --strict --no-interactive`.
- [x] 5.4 Write `docs/changes/add-portal-sign-out.md` from `docs/templates/change.md`, listing D4 as pending work, and decide whether D3 needs an ADR that links ADR-0002.
- [x] 5.5 Address the PR #6 review (2026-11-29): assert that `Sair` keeps keyboard focus while `Saindo…` is pending; record the acceptance of D1 and D4 and S1-19 as the owner of global `401` handling; attach the per-role result of the local API check (T15) without credentials or tokens. T15 ran on 2026-11-29 for Antonio; the result is in `docs/changes/add-portal-sign-out.md`.
- [x] 5.6 Obtain the Gate 2 verdict from a new session (PASSED on `5243a89`, 2026-11-29; a short Gate 2 covers 6.10 to 6.12), update the pull request against `develop` (S1-04 merged as `1c98a26`), and archive only after the user's explicit confirmation. Done: PR #6 merged into `develop` as `63af808` (2026-11-30). Archived on Antonio's decision of 2026-12-05 (release readiness PR).
- [x] 5.7 Address Gate 2 round 1 on `53dde80` (2026-11-29): specify the rejected-session cleanup in the `auth` delta ("A rejected session leaves no loaded data", covered by `session-cache.test.tsx`), and fix the pending-label wording in design decision 9.

## 6. Review fixes

- [x] 6.1 Run the sign-out mutation with `networkMode: "always"` so `Sair` ends the session while the browser reports being offline; cover it with `onlineManager.setOnline(false)` in `session-sign-out.test.tsx` and `context.setOffline(true)` in `e2e/sign-out.spec.ts`.
- [x] 6.2 Offer `Sair` on the unavailable-session screen with the same hook and pending state; cover `GET /api/v1/auth/me` and the logout call answering `503`, in Vitest and in the browser.
- [x] 6.3 Fire a double click within one tick with two synchronous `fireEvent.click` calls in a new test, so it fails when the in-flight ref is removed; the keyboard focus test stays as it is.
- [x] 6.4 Describe the pending `Sair` state in D9 as the code renders it (label and `aria-disabled` only).
- [x] 6.5 Cite PRD tables 4.2 and 10.1 for the page × role matrix.
- [x] 6.6 Replace the test-only `createPortalRoutes` with the exported production tree `portalRoutes` in `router.test.tsx`.
- [x] 6.7 Use the shared `sessionQueryKey` in the sign-out and router tests.
- [x] 6.8 Rebase onto `develop` after S1-04 merged; keep the whole-cache `clear()` on a rejected session and the S1-04 `rechecking` state.
- [x] 6.9 Stop waiting for the logout answer after 3 seconds with an `AbortSignal.timeout` signal, so a client with a shorter limit keeps it (D3); cover it in `session-sign-out.test.tsx` with a logout that never answers and the client's default limit (signed out between 2.9 and 5 seconds).
- [x] 6.10 Specify and implement `Sair` across the tabs of the same user with a `BroadcastChannel` (`session-broadcast.ts`, `useSignOut`, `SessionBoundary`), covered in `session-sign-out.test.tsx` and `e2e/sign-out.spec.ts` (three tabs: the one that signs out, a duplicate and another user's).
- [x] 6.11 Check the session again when a tab comes back after one minute (`refetchOnWindowFocus` on the session query), with a test for a `401` after a minute and one for no request within a minute.
- [x] 6.12 Pin the token-before-cache order of `Sair` with a test (Gate 2 found that no test failed when the order was swapped).
