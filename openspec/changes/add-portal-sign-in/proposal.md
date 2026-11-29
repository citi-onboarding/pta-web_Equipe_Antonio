## Why

S1-04 lets DistriLux staff sign in to the web portal with the e-mail and password issued by the administrator, so each person reaches only the pages of their role (PRD US-001, RN-08). Until now the portal shows a development preview profile that always acts as a seller in production, so a manager or finance user cannot reach their own pages. The API side (S1-01, `POST /api/v1/auth/login` and `GET /api/v1/auth/me`) is already merged.

## What Changes

- Add an `/entrar` page outside the portal layout with labelled `E-mail` and `Senha` fields, an `Entrar` button, an `Entrando…` progress state, and error messages that distinguish wrong credentials, too many attempts, and an unavailable service.
- After a successful sign-in, keep the session token for the browser tab and send it as `Authorization: Bearer <token>` on protected API calls.
- Resolve the signed-in user from `GET /api/v1/auth/me` and use that role for the landing page, the menu, and the no-access page defined in `src/app/navigation.ts`.
- Send a visitor without a valid session who opens an internal address to `/entrar`, and send a signed-in user who opens `/entrar` to their landing page.
- Show the signed-in user's e-mail in the portal header, because the API does not provide a name.
- **BREAKING (development only):** remove the development preview profile selector. Local review now signs in with the seeded test users against the local API.

### In Scope

The sign-in page, its validation and error states, token storage for the tab session, the Bearer header on protected calls, session resolution on load, redirects between `/entrar` and the role landing page, and the e-mail in the header.

### Out of Scope

The `Sair` action and `POST /api/v1/auth/logout`, the handling of a session that expires while a page is in use, and any further route guard assigned to S1-07. Password recovery, self-registration, user management, and any API change. The DistriLux v2 visual identity and the branded login scene, which depend on the v2 token migration that has its own change (`AGENTS.md`, "Interface and visual identity").

## Capabilities

### New Capabilities

- `auth`: Signing in to the portal, keeping the session for the browser tab, sending it to the API, and restoring the signed-in user on load.

### Modified Capabilities

- `portal-navigation`: The header shows the signed-in user's e-mail instead of a name, and the development preview profile selector is removed.

## Impact

- **Business:** managers, finance, and administrators reach their own landing pages; sellers stop seeing pages of other roles. This unblocks every later screen that reads protected data.
- **Security:** the token lives only in `sessionStorage` for the tab, is sent only on relative API paths of the configured API origin, and is never logged or placed in a URL. Wrong e-mail and wrong password show the same message, so the page does not reveal whether an account exists. Menu filtering remains presentation only; the API enforces data authorization.
- **API contract:** consumes the merged S1-01 contract (`openapi.json` of `pta-back_Equipe-Antonio`, PR #1) without changes. `VITE_API_URL` holds the API origin; feature paths start with `api/v1/`.
- **Code:** new `src/features/auth/`, a token helper in `src/shared/lib/`, new `src/app/session/` (session hooks, boundary, and client context), new `src/app/routes/login-page.tsx`, changes to `src/app/router.tsx`, `src/app/navigation.ts`, `src/app/layouts/app-layout.tsx`, and `src/app/providers.tsx`, removal of the preview profile files, the dev-preview Playwright project, and its browser test, updated unit and Playwright tests that now need a session (`src/app/router.test.tsx`, `src/app/providers.test.tsx`, `e2e/*.spec.ts`), and a literal-color guard test in `tests/architecture/`.
