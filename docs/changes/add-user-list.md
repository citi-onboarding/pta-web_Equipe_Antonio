---
change_id: add-user-list
date: 2026-12-09
status: in-progress
owners: [Bruno Rodrigues, Equipe Antonio]
tags: [users, portal, admin]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-09-add-user-list/
---

# S3-20 The administrator sees who can sign in

## Objective

The administrator (IT) had no way to see which accounts can sign in and with
which role: `/usuarios` showed only its title. It now lists every account.

## Change made

- New `src/features/users/`: Zod boundary, endpoint, `api` and `example`
  sources, query, table and states.
- `src/app/users-source.ts` picks the source; `src/app/routes/users-page.tsx`
  composes the page.
- New build setting `VITE_USERS_SOURCE=example|api`, default `api`, in the
  schema, `env.ts`, `.env.example`, `README.md`, `Dockerfile` and the
  Playwright preview.
- The loading and error states are a copy of the history load ones, because a
  feature cannot import another feature.
- `src/app/testing/portal-harness.tsx` now ends the session on a 401, as the
  portal does.

## Resulting behavior

- An administrator sees each account's e-mail, role (`Vendedor`, `Gerente`,
  `Financeiro`, `Administrador`) and seller code, in the order the API sends.
- An account without a seller code shows `—`, read as `Sem código de
vendedor`.
- An empty list reads `Nenhum usuário cadastrado.`.
- While loading, `Carregando…` is announced.
- A failed or invalid response shows `Não foi possível carregar os usuários.`
  with `Tentar novamente`, never sample accounts.
- Other roles see the no-access page and send no request.
- An expired session returns to `/entrar`; signing out drops the accounts.
- An example build shows invented accounts under `Contas inventadas · a lista
real ainda não está ligada.` and sends no request.

Screenshots (example build, invented accounts):

| Width | Light                                                         | Dark                                                        |
| ----- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| 390   | ![390 light](screenshots/add-user-list/users-390-light.png)   | ![390 dark](screenshots/add-user-list/users-390-dark.png)   |
| 1280  | ![1280 light](screenshots/add-user-list/users-1280-light.png) | ![1280 dark](screenshots/add-user-list/users-1280-dark.png) |

## Impact

- **Routes and navigation:** `/usuarios` is no longer a title-only page; no
  destination is. Access is unchanged: ADMIN only, enforced again by the API.
- **API contract:** consumes `GET /api/v1/users` (S3-20 back).
- **Merge order:** the API is merged and deployed first. Until then
  `/usuarios` shows its error state in production.
- **Environment:** no Vercel variable is needed, since the default is `api`.
- **Personal data:** only id, e-mail, role and seller code (the ERP seller
  name) are kept in the browser.

## Validations executed

On Node 22, 2026-12-09:

- `pnpm format:check`: passed.
- `pnpm verify` (typecheck, lint, tests, spec validation): passed.
- `pnpm test:coverage`: 153 files, 2438 tests passed; statements 97.73%,
  branches 95.17%, functions 98.66%, lines 98.53%.
- `pnpm build`: passed.
- `pnpm test:e2e`: 324 tests. "A seller forwards a blocked sample order" in
  `e2e/finance-queue.spec.ts` failed intermittently across full and repeated
  runs: its key press could reach the send button while a save kept it busy,
  and a busy button ignores it. The test now also waits for `aria-busy`, and
  passed 60 repeated runs.
- `openspec validate --all --strict`: 15 passed, 0 failed.
- `docker build`, default and `--build-arg VITE_USERS_SOURCE=example`: both
  built. The default container served `/health.json` and `/usuarios` (200); the
  bundles carry `api` and `example` respectively.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-09-add-user-list/proposal.md)
- [Users specification](../../openspec/changes/archive/2026-12-09-add-user-list/specs/users/spec.md)
- [Navigation delta](../../openspec/changes/archive/2026-12-09-add-user-list/specs/portal-navigation/spec.md)
- [Design](../../openspec/changes/archive/2026-12-09-add-user-list/design.md)
- [Tasks](../../openspec/changes/archive/2026-12-09-add-user-list/tasks.md)
- ADR: not applicable. The change is local to one screen and reversible, follows
  the existing source pattern, and ADR-0006 and ADR-0011 already cover the
  session and timeout behavior.

## Usage

Sign in as an administrator; the portal opens on `Usuários`. Accounts are still
created with `pnpm users:provision` in the API.

## Implementation notes

- `add-churn-risk-portal` modified the same `portal-navigation` requirement, so
  it was archived first, in this branch.
- `VITE_CHURN_RISK_SOURCE` is declared in the environment schema but not read
  in `env.ts`, so it always takes its default (`example`). Found here, not
  fixed here.
