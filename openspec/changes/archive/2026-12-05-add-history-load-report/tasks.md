## 1. SDD

- [x] 1.1 Record decisions D1 and D2 (Kaio, 2026-12-04) and the back contract in the task prompt and the proposal.
- [x] 1.2 Write the `history-load` spec with summary, list, filter, empty, failure, sample-data and access scenarios.
- [x] 1.3 Pass gate 1 (independent review of the task prompt and this change) before any test or production code.

## 2. Red: the developer writes failing tests, one slice at a time

Each Red run must fail on an assertion, not on an import or the environment. When a module does not exist yet, a minimal stub that only lets the test reach its assertion is allowed and recorded in `tdd-evidence.md`. MSW only simulates HTTP and never asserts inside a handler.

- [x] 2.1 Environment (`src/shared/lib/env/env.test.ts`): `VITE_HISTORY_LOAD_SOURCE` defaults to `example`, accepts `api`, rejects other values.
- [x] 2.2 API boundary (`src/features/history-load/__tests__/history-load-api.test.ts`, MSW): report and issues paths, query parameters sent only when set, Authorization header from the protected client, invalid bodies rejected by Zod.
- [x] 2.3 Labels and sample data (`src/features/history-load/__tests__/history-load-labels.test.ts`, `example-history-load.test.ts`): known reason and action labels, unknown code returned as is; sample list filtered by file and type and paged with a consistent total.
- [x] 2.4 Page (`src/app/routes/history-import-page.test.tsx`, MSW, `api` source): summary with formatted counts, problem labels and run time; "A carga ainda não rodou"; type filter → request with `type` and page 1, line 8.231 shown; file filter; next/previous pages and disabled ends; filter change resets the page; filter change while the new list is pending shows loading and no previous line; empty filter message; report error state and retry; list error state and retry; `example` source shows the notice and sends no request.
- [x] 2.5 Routing (`src/app/router.test.tsx`, `api` mode): a SELLER at `/carga-do-historico` sees the access-denied page and no history load request is sent.
- [x] 2.6 Browser (`e2e/history-load.spec.ts`, Playwright + axe): ADMIN sees the sample report and list, filters by type, no axe violations, no horizontal scroll at 390 px, light and dark screenshots.

## 3. Green

- [x] 3.1 Add the environment variable to `schema.ts`, `env.ts`, `.env.example` and `README.md`.
- [x] 3.2 Add the feature types, API functions, source, sample data, labels and query options.
- [x] 3.3 Add the components and compose them in `history-import-page.tsx` with `src/app/history-load-source.ts`.

## 4. Refactor

- [x] 4.1 Review names, duplication and component boundaries with all tests green; no behavior change.
- [x] 4.2 Review the interface with `citi-distrilux-design` in light and dark schemes at 390 px and desktop widths.

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm test:e2e` and `pnpm build`; record the result lines.
- [x] 5.2 Run `openspec validate add-history-load-report --strict`.
- [x] 5.3 Write `docs/changes/add-history-load-report.md` from `docs/templates/change.md` and record the ADR evaluation.
- [x] 5.4 Pass gate 2 (independent diff review) before the pull request. Done: Gate 2 PASS in round 1 with no blocking finding; PR #31 merged into `develop` as `a4286fb` (2026-12-05). Archived on Antonio's decision of 2026-12-05 (release readiness PR).

## 6. Review fixes (pull request 31)

- [x] 6.1 Add the focus, page-beyond-end and repeated-entries scenarios to the spec.
- [x] 6.2 Red: page tests for the three new scenarios; add the missing invalid-body case of the failed list request (coverage of existing behavior, expected to pass).
- [x] 6.3 Green: minimum page and list changes.
- [x] 6.4 Refactor with all tests green.
- [x] 6.5 Record the evidence of these fixes in `tdd-evidence.md`, rerun the gates, check light and dark at 390 px and desktop, and update the change document.
