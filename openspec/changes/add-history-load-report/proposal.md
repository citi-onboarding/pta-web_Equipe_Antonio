## Why

The administrator's "Carga do histórico" page is only a title. Without a report, nobody can see what the legacy history load (S2-10) corrected, discarded or left pending, and acceptance testing cannot check the load against RN-16. The API routes are added by the sibling S2-11 pull request in `pta-back_Equipe-Antonio`.

## What Changes

- Replace the title-only `/carga-do-historico` page with the history load report: the last completed load's date and time, one summary per source file (lines read, corrected, discarded and pending, and the lines per problem type), and the list of corrected, discarded and pending lines (file, line number, action and reason) with filters by file and by problem type and pagination.
- Show "A carga ainda não rodou" when no load has completed, a message of its own when the filters match nothing, a loading state, and an error state with a retry that never shows figures from samples or zeros.
- Show problem types and actions in Portuguese; an unknown reason code is shown as received.
- Add `VITE_HISTORY_LOAD_SOURCE=example|api` (default `example`), following `VITE_SALES_DASHBOARD_SOURCE`: the page starts with labelled sample data and switches to the API once the back routes are deployed.
- Keep the page ADMIN-only: any other role that types the address sees the access-denied page (existing portal navigation behavior), and the API answers 403.

### Non-goals

- Running the load from the page (it runs by script), spreadsheet or PDF export (kickoff: on screen only), and the Users and Synchronization pages (F29, F30).
- Original field values of a source line: the API does not return them (decision D1, Kaio, 2026-12-04).

## Capabilities

### New Capabilities

- `history-load`: the administrator's report of the latest completed legacy history load, with per-file counts, problem types, and the filterable, paginated list of corrected, discarded and pending lines.

### Modified Capabilities

None. The ADMIN-only route and access-denied behavior already belong to `portal-navigation`; this change does not alter them.

## Impact

- **Code:** new `src/features/history-load/` (types with Zod, API functions, data source, sample data, labels, query options, components); `src/app/routes/history-import-page.tsx` composes them; `src/app/history-load-source.ts` chooses the source; `src/shared/lib/env/schema.ts`, `env.ts`, `.env.example` and `README.md` gain `VITE_HISTORY_LOAD_SOURCE`.
- **API contract:** consumes `GET /api/v1/history-load/report` and `GET /api/v1/history-load/issues` from the back S2-11 branch; responses are validated with Zod at the feature boundary.
- **Security:** no secret; the session token goes through the protected client; the page shows no personal data (the API returns none).
- **Business:** gives the administrator and the acceptance session the RN-16 audit trail. Switching production to `api` needs the back pull request merged and `VITE_HISTORY_LOAD_SOURCE=api` set on Vercel (owner: Antonio).
