## Why

The sales manager must decide in time whether to renew each supply contract (US-021, RN-11). The `/contratos` page only shows a title today, while the API from task S2-15 (`GET /api/v1/contracts`) already computes each contract's notice deadline and situation. Task S2-16 shows that list in the portal.

## What Changes

- The manager's `/contratos` page lists every contract with customer, number, end of validity, notice deadline and situation, in the order the API returns (nearest notice deadline first).
- Each situation has its own label, icon and color: `Em dia`, `Avisar até dd/mm/aaaa`, `Prazo de aviso vencido` and `Vencido`. A contract with an amendment carries an `Aditivo` mark.
- The page shows its own messages for an empty list (`Nenhum contrato cadastrado`) and for a failed or invalid response, with a `Tentar de novo` action.
- The situation is shown as the server sends it. The page never computes it from the dates.
- A new public build setting, `VITE_CONTRACTS_SOURCE=example|api` (default `example`), picks labelled sample contracts or the protected API. The sample source shows the same sample-data note as the dashboard and sends no request.
- `Vencido` uses the shared status chip's neutral tone.

Out of scope: creating or editing contracts (F20), contract warnings and notifications (F22, US-022), any server change, and the access rule itself (the route is already MANAGER-only in `src/app/navigation.ts`, and the API checks the role again).

## Capabilities

### New Capabilities

- `contracts`: the manager's list of supply contracts with the notice-deadline situation, its sample and API sources, and its empty and error states.

### Modified Capabilities

- `portal-navigation`: `/contratos` leaves the list of title-only destinations (requirement "Destinations without content yet display placeholder titles" in `openspec/specs/portal-navigation/spec.md`). Its MANAGER-only access stays as it is.

## Impact

- **Business:** Fernanda sees which contracts need a notice decision and when, without a spreadsheet. The situation matches the server, so the portal and a future warning (F22) never disagree.
- **Security:** contracts are commercial data with no personal data. Only MANAGER reaches the page; the API checks the role again on every request. The response is validated with Zod: an unknown situation or a malformed date becomes the error state, never a guessed label. No secret is involved; `VITE_CONTRACTS_SOURCE` is public, like every `VITE_*` value.
- **API contract:** consumes `GET /api/v1/contracts` (`ContractList`: `asOf`, `contracts[]` with `number`, `customer.code`, `customer.companyName`, `endsOn`, `noticeDeadline`, `situation` ∈ `on_track | notify_by | notice_overdue | expired`, `hasAmendment`) as published by pta-back S2-15 (PR #25, on back `develop` `8223132`; schema checked on 2026-12-06). The default stays `example` until the back release is live in production and the contracts import there prints `Imported N contracts.`; then set `VITE_CONTRACTS_SOURCE=api` and redeploy. No API change.
- **Code:** new `src/features/contracts/`, `src/app/contracts-source.ts`, `src/app/routes/contracts-page.tsx`; `src/shared/ui/status-chip.test.tsx` (distinct glyphs and colours of the four tones); env schema, `.env.example`, `Dockerfile`, README; Playwright + axe spec.
