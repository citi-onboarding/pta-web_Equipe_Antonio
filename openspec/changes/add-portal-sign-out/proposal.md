## Why

S1-04 lets DistriLux staff sign in, but the `Sair` button in the portal header is disabled, so the next person at the same computer would find the previous person's session and cached data (PRD US-001, criterion 5). S1-07 completes the sign-in story: `Sair` must end the session, and a signed-in user who opens an address outside their role must see the wording the PRD prescribes. The API side (S1-01, `POST /api/v1/auth/logout`) is already merged.

## What Changes

- `Sair` becomes active. Selecting it calls the API to revoke the session, discards the token kept for the browser tab, removes every piece of data the portal had loaded, and opens `/entrar`.
- Sign-out always ends the session in the browser, whatever the API answers (success, an already expired session, an unavailable service, a network failure, or a timeout).
- While sign-out is pending the button reads `Saindo…` and a second activation sends no second request.
- After sign-out, the browser's back button and every internal address lead to `/entrar`.
- The no-access page heading changes from `Sem acesso a esta página` to `Você não tem acesso a esta página`, the wording of PRD US-001 (the PRD wins over other context).
- The page × role matrix already encoded in `src/app/navigation.ts` is proved against PRD tables 4.2 and 10.1 by a test; no role mapping changes.

### In Scope

The sign-out action and its pending state, the cleanup order (token, then cached data, then navigation), the new no-access heading, the matrix test, and the browser tests with one user of each role, and a rejected session on `GET /api/v1/auth/me` clearing all cached data instead of only the session entry.

### Out of Scope

Global handling of a `401` on protected requests other than `GET /api/v1/auth/me` (deferred to the first screen that loads real data; recorded in the design and in the change summary). Session-expiration messages, idle timers, "remember me", sign-out in other tabs, and a confirmation dialog before `Sair`. New guard or page files: the guard and the no-access page that S1-04 already delivered are kept with their names. Changing which roles see which page. Any API change. The DistriLux v2 token migration of the layout.

## Capabilities

### New Capabilities

- `auth`: Ending the session from the portal: the `Sair` action, its pending state, the cleanup of the tab's token and loaded data, and the return to `/entrar`. (The capability itself is introduced by the in-flight change `add-portal-sign-in`; this change only adds requirements to it.)

### Modified Capabilities

- `portal-navigation`: The no-access page heading reads `Você não tem acesso a esta página`, and a seller opening the dashboard address sees it.

## Impact

- **Business:** a shared computer no longer exposes the previous person's session, which meets US-001 criterion 5 and closes the PRD's "next person must see nothing" concern.
- **Security:** the token is discarded and the cache cleared even when the API call fails. Accepted trade-off: if the request never reached the API, the server session lives until its idle deadline. The token is sent only in the `Authorization` header of the logout request and never logged. Hiding pages stays presentation only; the API enforces access (RN-08).
- **API contract:** consumes the merged S1-01 `POST /api/v1/auth/logout` (`204` on success, `401` problem+json when the session is missing or expired) without changes.
- **Code:** new `src/features/auth/api/logout.ts` and `src/app/session/use-sign-out.ts`; changes to `src/app/session/session-boundary.tsx`, `src/app/layouts/app-layout.tsx`, `src/app/router.tsx`, and `src/app/routes/access-denied-page.tsx`; new and updated unit, integration, and Playwright tests; no dependency, environment variable, or secret.
- **Dependencies between changes:** this change is built on `add-portal-sign-in` (S1-04) and must be archived after it and after `add-portal-navigation`.
