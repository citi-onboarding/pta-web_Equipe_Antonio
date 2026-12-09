---
change_id: add-contract-notices
date: 2026-12-09
status: in-progress
owners: [Bruno Rodrigues]
tags: [contracts, notices, portal]
related_adrs: []
openspec_change: openspec/changes/add-contract-notices/
---

# S3-10 Contract notice warnings in the portal

## Objective

Bring server-selected contract notice deadlines to the attention of managers on the contracts page and sellers on their customer page, without letting a notices failure disrupt either main screen.

## Change made

Added a Zod-validated notices API source and labelled invented examples, a safe portal-destination allow-list, and a query shared by the contracts strip and the manager menu count. The portal selects contract notice kinds but preserves server order and server-provided detail text. Notices are shown only when their source mode matches the page's data source; the menu count is limited to MANAGER and matches the contracts page source.

Added `VITE_NOTICES_SOURCE` with an `example` default and documented the rollout dependency. Matching example notices are counted for the manager. The notices path does not fall back to examples after an API failure.

## Resulting behavior

- MANAGER sees the notice strip above `/contratos`; the `Contratos` menu entry includes an accessible count for non-empty notices from the matching source.
- SELLER sees server-filtered notices above `/clientes`, linked to the server-provided customer destination. The portal does not filter by portfolio or calculate deadlines.
- Empty, loading, failed, or invalid notice responses render no strip; the contracts table and customer search remain available.
- Invented notices are labelled, shown only alongside matching example data, and counted in the manager menu when both sources use examples.
- Destinations outside the role's allowed portal paths render as plain text.
- Customer links with safely encoded codes remain clickable, matching the S3-09 API's `encodeURIComponent` output; encoded separators remain plain text.

## Impact

The portal now consumes `GET /api/v1/notices` when `VITE_NOTICES_SOURCE=api`; there is no API or dependency change. Production rollout depends on back PR #57 (S3-09) being merged and deployed, with `VITE_CONTRACTS_SOURCE=api` and the seller's effective customer lookup source set to API. The change affects the contracts and customer pages, desktop and drawer navigation, and build-time public configuration. It introduces no external service impact and contains no real customer or contract data.

## Validations executed

- `pnpm format:check` — `All matched files use Prettier code style!`.
- `VITEST_MAX_WORKERS=2 pnpm verify` — `tsc --noEmit`, `eslint .`, 143 test files and 2,259 tests passed, OpenSpec validation 14/14 passed, and all skill mirror checks passed.
- `VITEST_MAX_WORKERS=2 pnpm test:coverage --reporter=dot` — 143 test files and 2,259 tests passed; statements 97.71%, branches 95.18%, functions 98.63%, lines 98.47%.
- `pnpm build` — passed; Vite emitted its existing chunk-size warning for a bundle over 500 kB.
- `CI=true pnpm test:e2e --reporter=line` — 321 passed, including the notice-strip axe and responsive scenarios. A non-CI full run completed 320/321; its sole unrelated finance-queue sample-order case passed in isolation on both the fetched `develop` and this branch.
- `pnpm spec:validate` — 14 passed, 0 failed.
- `pnpm test:datetime-timezones` — 48 passed in each of the two configured timezones.
- `docker build -t pta-web-s3-10 .` — passed. A temporary container returned `{"status":"ok","scope":"static-assets"}` from `curl http://127.0.0.1:3000/health.json` and was stopped.
- `git diff --check` — passed.

## Related artifacts

- Proposal: `openspec/changes/add-contract-notices/proposal.md`.
- Specifications: `openspec/changes/add-contract-notices/specs/contracts/spec.md` and `openspec/changes/add-contract-notices/specs/portal-navigation/spec.md`.
- Design: `openspec/changes/add-contract-notices/design.md`.
- Tasks: `openspec/changes/add-contract-notices/tasks.md`.
- ADR: Not applicable. This is a local, reversible portal integration using the existing API client, query cache, and configuration pattern; it establishes no durable architecture decision.

## Usage

Leave `VITE_NOTICES_SOURCE=example` for labelled invented notices. Switch to `api` only after S3-09 is deployed and both the contracts source and the seller's effective customer source use the API; rebuild and redeploy the portal after changing the setting.

## Implementation notes

Research plan for the PR: (1) confirm the S3-09 OpenAPI envelope, role filtering, ordering, and link contract; (2) trace existing contracts/customer source selection, notice UI, query keys, menu composition, and session cache behavior; (3) validate allow-listed destinations, malformed responses, source-mode matching, and failure isolation with invented MSW data; (4) review light/dark and phone/desktop layouts with axe. The rollout depends on back PR #57. Web PR #55 had already landed on `develop` before this branch was rebased; the contract count is integrated into its shared `use-menu-counts.ts`, preserving its existing counts for overdue customers and finance orders.

The sample sentence from the task is not assembled from fields: the published API provides only `title`, `detail`, `referenceDate`, and `link`, without separate contract number or company fields. The portal renders `detail` verbatim rather than parsing it. The notice `kind` schema intentionally remains a string, looser than the OpenAPI enum, so a future kind cannot invalidate the full response and hide contract warnings.

Gate 2 passed for commit `4b17296` after an independent review. The task remains in progress pending PR review and merge by Antonio. The change has not been archived.
