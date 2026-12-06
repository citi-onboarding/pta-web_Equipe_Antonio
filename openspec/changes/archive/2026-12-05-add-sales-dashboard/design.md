## Context

See `proposal.md` for motivation and `specs/` for the required behavior.

- **Base:** this change is built on the unmerged branch `feat/s1-07-rotas-protegidas` (`ef89b59`, PR #6), which already contains `feat/s1-04-tela-entrar` (PR #5). Decision of Kaio on 2026-11-29, following the precedent of back S1-16 stacked on S1-18. Merge order: PR #5, PR #6, then this change; if they are squash-merged, `develop` is merged into this branch and conflicts resolved there. **On 2026-11-29 (Antonio's review)** #5, #6, and #7 were squash-merged; `develop` (`6fde183`) was merged into this branch and the tree rebuilt as `develop` plus only `05994b7..aff58a5`, the S1-17 commits. Conflicts: three tests (`navigation.test.ts`, `providers.test.tsx`, `router.test.tsx`, keeping the #6 session helpers) and the two public variables of S1-14 and S1-17 side by side in `.env.example`, `Dockerfile`, `README.md`, the env schema, reader, and tests, and the changes index.
- **Session and transport:** S1-04 provides `PortalClientsContext` with `protectedClient` (`src/app/session/portal-clients.ts`), which sends the Bearer token through `getAuthHeaders`. ADR-0002 keeps the token in `sessionStorage` and clears the whole query cache on every token transition; S1-07 (`3e7f7c4`) also clears it when `GET /api/v1/auth/me` rejects the session. Routes are protected by `SessionPage`, which derives access from `menuForRole` in `src/app/navigation.ts`; every entry in `navigation` becomes a protected route in `src/app/router.tsx`.
- **Global `401`:** handling a `401` from protected requests other than `/me` is owned by S1-19 (S1-07 design D4, accepted 2026-11-29). This change only guarantees that its own figures disappear on a `401`.
- **API contract:** S1-16 on `feat/s1-16-painel-comercial` (`fd8af94`), files `src/modules/sales-dashboard/sales-dashboard.schemas.ts`, `.service.ts`, `.openapi.ts`, and `openapi.json`. The service orders `bySeller` and `byState` by total descending and customers by longest delay, then overdue amount, then code; receivables by days overdue. `weekStart` must be a Monday on or after `2026-10-12`. The API has no seller query parameter. S1-16 entered back `develop` as `361680f` (2026-11-29); its `openapi.json` matches `types/sales-dashboard.ts` field by field.
- **Visual identity:** the DistriLux v2 tokens are not in `src/shared/styles/globals.css` on any branch; only `background`, `foreground`, and their dark values exist. `src/shared/ui/` has `drawer.tsx`, `navigation-link.tsx`, and `page-heading.tsx`.
- **Dates:** `src/shared/lib/datetime.ts` parses timestamps with a time (`parseWallClock`, `parseAbsolute`); there is no helper for a date-only `YYYY-MM-DD`.

## Goals / Non-Goals

**Goals:**

- Every scenario in `specs/` maps to an automated test, except the visual review in two schemes, which is also checked by hand with screenshots.
- The same pages work unchanged in `example` and `api` mode; switching is configuration only.

**Non-Goals:**

- Computing revenue, overdue amounts, days overdue, or portfolios in the browser: the API does it (RN-17, RN-08).
- Showing per-seller or per-state change against the previous week: the card asks for the lists, and `previousTotalCents` in those entries is validated but not displayed.

## Decisions

1. **D1 — Source chosen by `VITE_SALES_DASHBOARD_SOURCE`.** Values `example | api`, default `example`, validated in `src/shared/lib/env/schema.ts` with the other public variables, added to `env.ts`, `.env.example`, the `Dockerfile` build arguments (default `example`), and the README table. The app layer reads it and gives the feature's query options either the real fetchers (bound to `protectedClient`) or the sample fetchers; the feature never reads the environment. **Accepted by Kaio on 2026-11-29.** Rejected: a code constant switched by a later PR (needs a code change to go live), and an on-screen toggle (one more state to test and a way to confuse real and sample figures). Errors in `api` mode never fall back to sample data. Not an ADR: local to one feature and reversible by deleting the variable once S1-16 is live.
2. **D2 — Change format: one decimal, arrow and sign.** `▲ +14,5% · +R$ 23.300,00`, `▼ −3,2% · −R$ 967,50`, `■ 0,0% · sem variação`, halves away from zero, accessible name `Alta de` / `Queda de` / `Sem variação`. Computed with integer arithmetic on cents (basis points scaled and rounded on absolute values) so that `0,25%` is not lost to floating point. **Accepted by Kaio on 2026-11-29.** Rejected: whole percentages and two decimals. The minus sign is `−` (U+2212) in the change and in negative money, so both read the same.
3. **D3 — No-access text inherited from S1-07.** This change adds no copy to `AccessDeniedPage`; the heading `Você não tem acesso a esta página` arrives with PR #6. Tests assert that heading because the base contains it. **Accepted by Kaio on 2026-11-29.**
4. **D4 — Visual tokens as in S1-04 D11.** Only `bg-background`, `text-foreground`, and `currentColor` with opacity (borders, muted text, focus rings); status and change are carried by arrow, sign, and text, never by color. The v2 migration replaces these classes later. **Accepted by Kaio on 2026-11-29.** `tests/architecture/literal-colors.test.ts` is extended to `src/features/sales-dashboard/` and the new shared files. Rejected: running the v2 migration inside this task (its own change per `AGENTS.md`, conflicts with S1-07, S1-14, and S1-19) and waiting for it.
5. **D5 — Minimal shared pieces created here.** `src/shared/lib/currency.ts` (cents → reais with U+2212 for negatives), a civil-date module in `src/shared/lib/` (format `YYYY-MM-DD` as `dd/mm/aaaa`, add days, last closed week from an instant at UTC−03:00, as back ADR-0008 uses a fixed offset), and `src/shared/ui/card.tsx`. No `StatusChip` or `Button`, which these screens do not need. **Accepted by Kaio on 2026-11-29;** Kaio tells the S1-19 owner to reuse them. Civil dates are handled as strings and integer day counts in UTC, never through `new Date("YYYY-MM-DD")` in local time; this is the date-only counterpart of the `AGENTS.md` rule on `parseWallClock`/`parseAbsolute`.
6. **D6 — Last closed week in each mode.** In `api` mode the first request has no `weekStart`, and the returned `week.start` is remembered as the last closed week to disable `Próxima semana`; the browser clock does not decide it. In `example` mode the sample fetcher computes it from the current instant with the shared civil-date module. The earliest week `2026-10-12` is a constant mirrored from the S1-16 service and documented next to it.
7. **D7 — Query keys and stale data.** Keys are `["sales-dashboard", source, "weekly-revenue", weekStart ?? "latest"]` and `["sales-dashboard", source, "overdue-customers"]`. No `placeholderData`/`keepPreviousData`, so a new week shows `Carregando…` instead of another week's figures, and a late response for an abandoned week only fills that week's own key, never the key on screen. The page renders the error state whenever the query is in error, even if stale data exists, so a `401` hides earlier figures. Sign-out and sign-in already clear the whole cache (ADR-0002, S1-07).
8. **D8 — Seller filter is local.** The manager's filter works on the list the API returns for MANAGER/FINANCE; options are the distinct `seller` values sorted with `localeCompare(…, "pt-BR")`; matching is exact string equality on the validated value, with no normalization. The seller page simply omits the column and the filter; the API restricts the portfolio.
9. **D9 — Generator not used before Red.** `pnpm gen:feature sales-dashboard` writes production files together with tests, which breaks "test before production" in `AGENTS.md`; files are created by hand after each Red.

10. **D10 — Antonio's review (2026-11-29).** Accepted: D1 to D9; D4 and D5 as the exception to the card, which asked for `Button`, `StatusChip`, and the v2 `Card` (the portal has no v2 tokens yet; the migration is its own change, Sprint 2). The earliest week stays the constant `2026-10-12` for now; reading `reason` (`open` | `not_covered`) from the `400` replaces it in Sprint 2 together with F11 (`FLAG-semanas-antes-de-12-10`). Fixed in this PR: the comparison card names the previous week's dates from `previousWeek`; the overdue count on the Semana tab cites its own `asOf`; both tab panels stay in the DOM so each `aria-controls` names an element; a seller who leaves the list on refresh is forgotten; the limit of `Próxima semana` follows the latest answer without `weekStart`; a failed week hides its dates.

## Risks / Trade-offs

- [S1-16 changes during review] → Before switching to `api`, compare the integrated `openapi.json` on back `develop` with the Zod schemas here; a contract change updates this spec first.
- [Stacked on two unmerged PRs] → Rebase or merge `develop` when #5 and #6 land; the PR description states the dependency.
- [Sample figures mistaken for real] → Notice always visible in `example` mode, invented names only, and a test that the notice never appears in `api` mode.
- [Earliest week mirrored on the client] → If the API extends coverage, `Semana anterior` stops early until the constant changes; an API `400` for an earlier week is unreachable from the UI.
- [Example-mode clock in the browser] → Only affects which sample week opens first; real mode follows the API.
- [Visual without v2 tokens] → Accepted per D4; the migration change must include these screens.

## Migration Plan

1. Merge with `VITE_SALES_DASHBOARD_SOURCE` unset (sample mode) once PRs #5 and #6 are merged.
2. After S1-16 reaches back `develop` and is deployed, compare its `openapi.json` with this change, then set `VITE_SALES_DASHBOARD_SOURCE=api` as a Railway build argument and redeploy. Rollback: set it back to `example` and redeploy. (2026-11-29: S1-16 is on back `develop` as `361680f` and the contract matches; what remains is the deployment of both services.)
