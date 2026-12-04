## Context

See `proposal.md` (Why). The route `/carga-do-historico` exists, is ADMIN-only through `src/app/navigation.ts` and `SessionPage`, and renders only `PageHeading`. The sales dashboard (S1-17) set the pattern for a page backed by a new API: a build-time source switch (`VITE_SALES_DASHBOARD_SOURCE`, `src/app/sales-dashboard-source.ts`), an injected source object in the feature, Zod schemas at the boundary, TanStack Query options, and `QueryResult`/`SampleDataNotice` states. The back contract is the S2-11 back branch (`GET /api/v1/history-load/report`, `GET /api/v1/history-load/issues?file=&type=&page=&pageSize=`).

## Goals / Non-Goals

**Goals:** one feature `src/features/history-load/` that the page composes; the same layering as `sales-dashboard`. **Non-goals:** filters in the URL (kept in component state, as in the S1-17 seller filter), promoting the S1-17 state components to `src/shared` (a refactor of another feature, out of scope).

## Decisions

1. **Feature layout.** `types/history-load.ts` (Zod schemas mirroring the back response schemas, with the back commit they were checked against), `api/get-history-load-report.ts` and `api/get-history-load-issues.ts` (only call the injected `ApiClient`), `api/history-load-source.ts` (`example | api` source object), `lib/example-history-load.ts` (fictitious report and in-memory filtered/paged list), `lib/history-load-labels.ts` (Portuguese labels of actions, reason codes and the file names in the summary), `queries/history-load-queries.ts` (query options; keys include source kind, file, type and page), `components/` (summary, filters, issues table, pagination, states). _Alternative:_ fetch inside the page — rejected by the SRP rule in `AGENTS.md`.
2. **Source switch.** `src/app/history-load-source.ts` reads `env.VITE_HISTORY_LOAD_SOURCE` (`z.enum(["example","api"]).default("example")` in `schema.ts`), exactly like `sales-dashboard-source.ts`; the API source uses `PortalClientsContext.protectedClient`. A failed API request never falls back to sample data.
3. **States.** The feature keeps its own small `LoadingState`, `ErrorState` and `SampleDataNotice` equivalents (same copy as S1-17) because a feature cannot import another feature. A filter change shows loading, never the previous filter's rows (the query key changes; no `placeholderData`).
4. **Filters and paging.** File and type options come from the report (`files[].sourceFile`, distinct `problems[].reason`), sorted by label. Changing either resets the page to 1. Pagination shows "Página X de Y" and previous/next buttons, disabled at the ends. The page size is the API default (50), not sent.
5. **Numbers and dates.** Counts use `Intl.NumberFormat("pt-BR")`; the run time uses `parseAbsolute` + `formatRecifeDateTime` from `src/shared/lib/datetime.ts`.
6. **Visual identity (`citi-distrilux-design`).** Shared components: `PageHeading`, `Card` (one per source file), `Button` for retry and pagination. Tokens: `bg-surface-raised`, `border-line`, `text-ink`, `text-ink-muted`, `font-display` for headings and numbers labels, `font-sans` for body, `rounded-md`/`rounded-lg`; the action is written as plain text ("Corrigida", "Descartada", "Pendente"), with no status color or chip (a corrected, discarded or pending line is an audit fact, not an alert). The table uses automatic layout, whose minimum width fits 390 px, so the page has no horizontal scroll and no keyboard-inaccessible scroll region (a fixed layout overflowed and a scrolling container failed axe `scrollable-region-focusable`).

## Risks / Trade-offs

- [Back contract changes before merge] → the schemas cite the back commit checked; the Portão 2 compares them with the back `openapi.json`.
- [Reason codes added by a later preparation] → unknown codes are shown as received, not hidden.
- [Production stays on sample data until the variable is set] → the notice is always visible in `example`; switching needs the back merge and `VITE_HISTORY_LOAD_SOURCE=api` on Vercel (Antonio).

## Migration Plan

Deploy with the default `example`. After the back pull request is merged and deployed, set `VITE_HISTORY_LOAD_SOURCE=api` on Vercel and redeploy. Rollback: set it back to `example` or revert.
