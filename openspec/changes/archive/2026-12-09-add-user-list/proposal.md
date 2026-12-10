## Why

The administrator (IT) needs to see who can sign in to the portal and with which role. `/usuarios`, the administrator's landing page, shows only its title because the API had no list of users. Task S3-20 adds `GET /api/v1/users` to the API and this change shows it.

## What Changes

- `/usuarios` lists every account in a table with `E-mail`, `Perfil` and `Código de vendedor`, in the order the API sends (by e-mail), with the role in Portuguese.
- The screen has loading, empty and error states, with a retry after an error.
- The data source is chosen at build time by `VITE_USERS_SOURCE=example|api`, default `api`. Example mode shows invented accounts under a notice and sends no request.
- `/usuarios` stops being a title-only destination.

In scope: the read-only list and its states.

Out of scope: creating, editing or deactivating accounts, password reset, search, filters, sorting controls, pagination, menu counts, any other column, and the role names of the account menu. Accounts are still created with `pnpm users:provision`.

## Capabilities

### New Capabilities

- `users`: the read-only list of portal accounts for the administrator.

### Modified Capabilities

- `portal-navigation`: `/usuarios` shows the list, so no destination is title-only any more.

## Impact

- Business: the administrator can check portal access without asking for a database query.
- Security and personal data: the screen is ADMIN only, as the route already is; the API enforces it. Only id, e-mail, role and seller code (the ERP seller name) are kept in the browser, and signing out drops them.
- API contract: consumes `GET /api/v1/users` → `200 { users: [{ id, email, role, sellerCode }] }`, 401 without a session, 403 for other roles. The API must be deployed first.
- Code: new `src/features/users/`, `src/app/users-source.ts`, `src/app/routes/users-page.tsx`, one environment variable (`.env.example`, `README.md`, `Dockerfile`, `playwright.config.ts`).
