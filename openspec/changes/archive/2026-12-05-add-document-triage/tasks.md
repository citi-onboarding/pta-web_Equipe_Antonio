## 1. SDD

- [x] 1.1 Confirm specs and design against the approved execution prompt (T01–T17) and the back contract at `cd8cb9a`.
- [x] 1.2 Run `pnpm exec openspec validate add-document-triage --strict --no-interactive` and `pnpm spec:validate`.

## 2. Red (the developer confirms before each phase; one slice at a time)

- [x] 2.1 Slice i — transport: `requestBlob`, `FormData` bodies, per-request timeouts, JSON path unchanged (T01–T03).
- [x] 2.2 Slice ii — environment and delivery: `VITE_TRIAGE_SOURCE` values and the Dockerfile argument (T16, setting part).
- [x] 2.3 Slice iii — contract and sources: schemas, endpoint calls, sample fixtures, the CNPJ formatter move, the node-environment setup guard (T05b, T16).
- [x] 2.4 Slice iv — upload: file checks, request shape, waiting state, slow answer, errors, no double send (T04, T05, T05c, T08–T10).
- [x] 2.5 Slice v — result and detail route: inert text, statuses, error states, roles (T06, T07, T14).
- [x] 2.6 Slice vi — list and download (T12, T15).
- [x] 2.7 Slice vii — session and reporting guards (T11, T13).
- [x] 2.8 Slice viii — browser: keyboard flow, axe in both schemes, 390 px, download under the published CSP, visual and role routes (T17).
- [x] 2.9 Pagination focus: the page controls and keyboard focus survive loading another page.
- [x] 2.10 Content policy: Zod configured without code generation before any schema, proven in unit, architecture, and browser tests.

## 3. Green

- [x] 3.1 Extend the shared API client.
- [x] 3.2 Add the variable to the environment schema, `env.ts`, `.env.example`, `Dockerfile`, `README.md`, and `playwright.config.ts`.
- [x] 3.3 Add `src/features/document-triage/` and `src/shared/lib/format-cnpj.ts`.
- [x] 3.4 Fill `/triagem`, add the detail route and the source selection in `src/app`, and add `/triagem` to the pages with content in the router test.
- [x] 3.5 Run each slice's tests after its code.

## 4. Refactor

- [x] 4.1 Remove duplication and leftover generator samples, keeping layer boundaries and all tests green.

## 5. Consolidation

- [x] 5.1 Review both pages with `citi-distrilux-design web` in light and dark at 390 px and 1280 px; save screenshots under `docs/changes/screenshots/add-document-triage/`.
- [x] 5.2 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build`, `pnpm test:e2e`, and strict OpenSpec validation of this change.
- [x] 5.3 Write `docs/changes/add-document-triage.md` and `docs/adr/0008-file-transfer-through-the-shared-api-client.md`, and ADR-0009 for Zod without code generation.
- [x] 5.4 Gate 2 PASS, then the pull request to `develop`; archive only after explicit confirmation. Done: Gate 2 PASS in round 2 on `3017eab` (2026-12-04); PR #28 merged into `develop` as `413d771` (2026-12-05). Archived on Antonio's decision of 2026-12-05 (release readiness PR).
