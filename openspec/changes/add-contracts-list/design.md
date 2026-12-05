## Context

`/contratos` is already a MANAGER-only route (`src/app/navigation.ts`) that renders a heading. pta-back task S2-15 publishes `GET /api/v1/contracts` (`contracts.schemas.ts`, `openapi.json` `ContractList`, PR #25 head `71b2c42`), which returns `asOf` and the contracts already ordered by ascending `noticeDeadline` then `number`, each with the situation computed on the server (`on_track | notify_by | notice_overdue | expired`, warning window 30 days). That route is not yet on back `develop`.

The sales dashboard (`src/features/sales-dashboard/`, `src/app/sales-dashboard-source.ts`, `src/app/routes/overdue-customers-page.tsx`) already sets the pattern this change repeats: a source object chosen by a public build setting, sample data with a note, TanStack Query options keyed by the source kind, and error-first rendering. Features cannot import each other, so the contracts feature has its own states instead of importing the dashboard's.

## Goals / Non-Goals

**Goals:**

- List the contracts with the server's situation, never a value computed in the browser.
- Same calendar day on screen as in the response, through `src/shared/lib/civil-date.ts`.
- Sample contracts until the S2-15 route is deployed, then a build switch to the API.

**Non-Goals:**

- Creating or editing contracts (F20), contract warnings (F22, US-022), filters or sorting controls, any server change.

## Decisions

1. **Feature `contracts` with a source object.** `src/features/contracts/` holds `types/contracts.ts` (Zod schema of `ContractList`), `api/get-contracts.ts` (calls the injected `ApiClient` at `api/v1/contracts`), `api/contracts-source.ts` (`createApiContractsSource`, `createExampleContractsSource`), `lib/example-contracts.ts`, `queries/contracts-queries.ts` (key `["contracts", source.kind, "list"]`) and `components/` (`contracts-table.tsx`, `situation-chip.tsx`, `contracts-states.tsx`). `src/app/contracts-source.ts` picks the source from `VITE_CONTRACTS_SOURCE` and the protected client, like `sales-dashboard-source.ts`. Rejected: one generic `VITE_*_SOURCE` for every feature (changes unrelated features); reading `env` inside the feature (composition belongs to `src/app`).
2. **`VITE_CONTRACTS_SOURCE=example|api`, default `example`** (Kaio, 2026-12-04), because the API route is not on back `develop` yet. Added to the env schema, `.env.example`, `Dockerfile` build args and README. Rejected: default `api` (the published portal would show only the error until S2-15 is deployed).
3. **The server's order and situation are shown as they come.** The table renders rows in response order and maps each situation to a fixed label; there is no date comparison in the page. The `notify_by` label uses the response's `noticeDeadline`. Rejected: sorting or recomputing in the browser (could disagree with the server and with the future F22 warning).
4. **Strict schema.** `situation` is a `z.enum` of the four values and dates are `z.iso.date()`; anything else makes the query fail, which shows the error state. Rejected: showing an unknown situation as text (a guessed label on a deadline the manager relies on).
5. **Fourth, neutral status tone** (Kaio, 2026-12-04). `StatusChip` in `src/shared/ui/status-chip.tsx` gains `tone="neutral"` with `bg-surface-alt text-ink-muted` and its own glyph, used for `Vencido`: the contract is over and no notice action is left. Mapping: `Em dia` → `ok` (✓), `Avisar até` → `warn` (!), `Prazo de aviso vencido` → `bad` (×), `Vencido` → `neutral`. Measured pairs: `ink-muted` on `surface-alt` ≈ 6.8:1 light and ≈ 8:1 dark (from the token values in `globals.css`); axe confirms in the E2E. Rejected: reusing `bad` for `Vencido` (two situations with one color, against the card's "four colors"). No ADR: a local, reversible addition built from existing tokens; re-evaluated in `citi-close-change`.
6. **Amendment mark as text.** `Aditivo` is a small outlined tag (`border-line-forte`, `text-ink-muted`, `rounded-sm`, Saira 600 13px) next to the contract number, not a status color.
7. **Error copy from the card.** `Não foi possível carregar os contratos.` with `Tentar de novo` (Kaio, 2026-12-04), although the dashboard says `Tentar novamente`. The sample-data note reuses the dashboard's exact sentence.
8. **Sample data.** Invented companies and numbers (`EX-…`), dates built from today in Recife with fixed offsets so that each situation matches RN-11 on that day: one per situation, at least one amendment, sorted like the server. The sample source is the fake server; the page still does not compute anything.

DistriLux tokens and shared components: `PageHeading`, `StatusChip` (`ok`, `warn`, `bad`, new `neutral`), `Button` for `Tentar de novo` if its outlined variant fits, `line`, `line-forte`, `ink`, `ink-muted`, `surface-alt`, `font-display`, `tabular-nums` for numbers and dates.

9. **Navigation delta as MODIFIED.** `/contratos` leaves the requirement "Destinations without content yet display placeholder titles", which exists only in the unarchived changes `add-portal-navigation` and `add-sales-dashboard`. The delta is MODIFIED with the full table minus `/contratos`, so archives must run in order: `add-portal-navigation`, `add-sales-dashboard`, then `add-contracts-list`. Rejected: REMOVED + ADDED under a new name (renames a requirement other changes still describe).

## Risks / Trade-offs

- [S2-15 renames a field or situation before merge] → the schema in `types/contracts.ts` cites back `71b2c42`; recheck `openapi.json` on back `develop` before switching the build to `api`.
- [Five columns at 390 px] → compact text, wrapping cells and a chip that may wrap; the E2E asserts no horizontal scroll at 390 px.
- [Shared chip change] → existing three tones keep their classes and glyphs; `status-chip.test.tsx` gains the fourth tone and keeps the distinct-glyph check.
- [Sample offsets near a boundary] → offsets sit away from the 30-day boundary and from today, and a test checks them against RN-11 for several instants.
