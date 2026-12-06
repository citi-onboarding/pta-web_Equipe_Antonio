## Context

`/contratos` is already a MANAGER-only route (`src/app/navigation.ts`) that renders a heading. pta-back task S2-15 publishes `GET /api/v1/contracts` (`contracts.schemas.ts`, `openapi.json` `ContractList`, PR #25, on back `develop` `8223132`), which returns `asOf` and the contracts already ordered by ascending `noticeDeadline` then `number`, each with the situation computed on the server (`on_track | notify_by | notice_overdue | expired`, warning window 30 days). S2-15 is on back `develop` (`8223132`); the schema was checked on 2026-12-06. The default stays `example` until the back release is live in production and the contracts import there prints `Imported N contracts.`; then set `VITE_CONTRACTS_SOURCE=api` and redeploy.

The sales dashboard (`src/features/sales-dashboard/`, `src/app/sales-dashboard-source.ts`, `src/app/routes/overdue-customers-page.tsx`) already sets the pattern this change repeats: a source object chosen by a public build setting, sample data with a note, TanStack Query options keyed by the source kind, and error-first rendering. Features cannot import each other, so the contracts feature has its own states instead of importing the dashboard's.

## Goals / Non-Goals

**Goals:**

- List the contracts with the server's situation, never a value computed in the browser.
- Same calendar day on screen as in the response, through `src/shared/lib/civil-date.ts`.
- Sample contracts until production has the S2-15 route and the imported contracts, then a build switch to the API.

**Non-Goals:**

- Creating or editing contracts (F20), contract warnings (F22, US-022), filters or sorting controls, any server change.

## Decisions

1. **Feature `contracts` with a source object.** `src/features/contracts/` holds `types/contracts.ts` (Zod schema of `ContractList`), `api/get-contracts.ts` (calls the injected `ApiClient` at `api/v1/contracts`), `api/contracts-source.ts` (`createApiContractsSource`, `createExampleContractsSource`), `lib/example-contracts.ts`, `queries/contracts-queries.ts` (key `["contracts", source.kind, "list"]`) and `components/` (`contracts-table.tsx`, `situation-chip.tsx`, `contracts-states.tsx`). `src/app/contracts-source.ts` picks the source from `VITE_CONTRACTS_SOURCE` and the protected client, like `sales-dashboard-source.ts`. Rejected: one generic `VITE_*_SOURCE` for every feature (changes unrelated features); reading `env` inside the feature (composition belongs to `src/app`).
2. **`VITE_CONTRACTS_SOURCE=example|api`, default `example`** (Kaio, 2026-12-04), first because the API route was not on back `develop`; it is now (`8223132`), and the default stays `example` until production has the contracts (see Context). Added to the env schema, `.env.example`, `Dockerfile` build args and README. Rejected: default `api` (the published portal would show only the error, or an empty list, until S2-15 is deployed and the contracts are imported).
3. **The server's order and situation are shown as they come.** The table renders rows in response order and maps each situation to a fixed label; there is no date comparison in the page. The `notify_by` label uses the response's `noticeDeadline`. Rejected: sorting or recomputing in the browser (could disagree with the server and with the future F22 warning).
4. **Strict schema.** `situation` is a `z.enum` of the four values and dates are `z.iso.date()`; anything else makes the query fail, which shows the error state. Rejected: showing an unknown situation as text (a guessed label on a deadline the manager relies on).
5. **Fourth, neutral status tone** (Kaio, 2026-12-04). `Vencido` uses `StatusChip` `tone="neutral"`: the contract is over and no notice action is left. This branch first added that tone (`bg-surface-alt text-ink-muted`, glyph ■). When `develop` was merged in (2026-12-05), it already had a `neutral` tone from S2-09 (`bg-surface-alt text-ink`, glyph •, used for order drafts). The branch keeps that one, so the shared chip has one neutral tone and other screens do not change. Mapping: `Em dia` → `ok` (✓), `Avisar até` → `warn` (!), `Prazo de aviso vencido` → `bad` (×), `Vencido` → `neutral`. `ink` on `surface-alt` has more contrast than the `ink-muted` pair first measured (≈ 6.8:1 light, ≈ 8:1 dark); axe confirms in the E2E. Rejected: reusing `bad` for `Vencido` (two situations with one color, against the card's "four colors"). No ADR: it reuses an existing tone.
6. **Amendment mark as text.** `Aditivo` is a small outlined tag (`border-line-forte`, `text-ink-muted`, `rounded-sm`, Saira 600 13px) next to the contract number, not a status color.
7. **Error copy from the card.** `Não foi possível carregar os contratos.` with `Tentar de novo` (Kaio, 2026-12-04), although the dashboard says `Tentar novamente`. The sample-data note reuses the dashboard's exact sentence.
8. **Sample data.** Invented companies and numbers (`EX-…`), dates built from today in Recife with fixed offsets so that each situation matches RN-11 on that day: one per situation, at least one amendment, sorted like the server. The sample source is the fake server; the page still does not compute anything.

DistriLux tokens and shared components: `PageHeading`, `StatusChip` (`ok`, `warn`, `bad`, `neutral`), `Button` for `Tentar de novo` if its outlined variant fits, `line`, `line-forte`, `ink`, `ink-muted`, `surface-alt`, `font-display`, `tabular-nums` for numbers and dates.

9. **Navigation delta as MODIFIED.** `/contratos` leaves the requirement "Destinations without content yet display placeholder titles", which is in `openspec/specs/portal-navigation/spec.md` since `add-portal-navigation`, `add-sales-dashboard` and later changes were archived on `develop`. The delta is MODIFIED with the current requirement minus `/contratos`, rewritten from the main spec after merging `develop` (2026-12-05). Rejected: REMOVED + ADDED under a new name (renames a requirement other changes still describe).

## Risks / Trade-offs

- [S2-15 renames a field or situation before merge] → the schema in `types/contracts.ts` cites back `develop` `8223132`, checked on 2026-12-06; recheck `openapi.json` on the back release before switching the build to `api`.
- [Five columns at 390 px] → compact text, wrapping cells and a chip that may wrap; the E2E asserts no horizontal scroll at 390 px.
- [Shared chip change] → after the merge of `develop` the chip keeps the `neutral` tone already there; `status-chip.test.tsx` keeps develop's tests and adds the four-distinct-glyphs and per-tone colour checks.
- [Sample offsets near a boundary] → offsets sit away from the 30-day boundary and from today, and a test checks them against RN-11 for several instants.
