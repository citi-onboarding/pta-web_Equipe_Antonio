## 1. SDD and merged-base preparation

- [x] 1.1 Read repository rules, contributing guide, project/business/environment context and DistriLux web references; accept the supplied S1-19 decisions without reopening them.
- [x] 1.2 Fetch develop over HTTPS, adapt to merged PRs #7/#8 at 8ad4f8f, create feat/s1-19-busca-ficha-cliente, and install with --frozen-lockfile using Node 22/pnpm 12.5.1.
- [x] 1.3 Confirm merged currency.ts, currency.test.ts, civil-date.ts, civil-date.test.ts and card.tsx match the S1-17 branch byte-for-byte; reuse without recreation (T24).
- [x] 1.4 Obtain per-artifact OpenSpec instructions and write proposal, customer-lookup/navigation/auth deltas and design, including moved S1-07 D4 scope, high risk and merged ERP-query impact.
- [x] 1.5 Validate this change strictly and all specifications; record the commands and their real output (planning portion of T29; delivery evidence remains pending).

## 2. Slice 1 — shared pieces and environment: Red, Green, Refactor

- [x] 2.1 Red checkpoint: explain the first scenarios and intended tests in Portuguese and obtain a fresh user confirmation before writing tests, following citi-tdd-cycle. Confirmed by the user on 2026-11-29; signed phase commits also explicitly authorized.
- [x] 2.2 Red: write shared StatusChip tests (different glyph per tone, mandatory label), Button tests (enabled callback once, aria-disabled, focusable/no-op), debounce timing/cancellation tests, and environment default/accepted/rejected-value tests; extend delivery and literal-color coverage where targets exist (T24–T26). Run narrow tests, fix test defects, and retain actual assertion-failure output; import failures alone do not complete Red. Completed after the user's explicit minimal-scaffolding exception; see shared Red evidence below.
- [x] 2.3 Green checkpoint: explain minimal shared/UI/environment changes and obtain fresh confirmation. Environment and shared subcycles each received separate user confirmation.
- [x] 2.4 Green: add StatusChip, Button and use-debounced-value; add the customer source schema/import-meta mapping, .env.example, Docker ARG/ENV and README setting; leave merged helpers/Card unchanged. Run the same narrow tests and retain output.
- [x] 2.5 Refactor checkpoint: explain structural improvements (or justify none) and obtain fresh confirmation; keep observable behavior unchanged, rerun relevant tests and record output. Both environment and shared subcycles completed with separate confirmations; no additional abstraction was justified.
- [x] 2.6 Complete the environment-only Red/Green/Refactor subcycle with user confirmations, passing environment/delivery tests and signed phase commits. Shared UI and debounce portions of 2.2–2.5 remain pending.

## 3. Slice 2 — types and consistency: Red, Green, Refactor

- [x] 3.1 Run pnpm gen:feature customer-lookup at this slice's start; rename/remove every placeholder and its generated test before the first commit, retaining no scaffold implementation as completed product code.
- [x] 3.2 Red checkpoint then tests: obtain fresh confirmation; write contract rejection, eligibility equivalence/order, integer/civil-date and CNPJ/leading-zero scenarios using invented fixtures (T11, T13, T16 schema half, T28). Run and record valid assertion failures before production implementation. The user explicitly authorized minimal schema/formatter scaffolding in this Red checkpoint.
- [x] 3.3 Green checkpoint then implementation: obtain fresh confirmation; implement customer schemas with consistency superRefine and format-cnpj, without checking/recomputing available-credit arithmetic. Run the same tests and record output.
- [x] 3.4 Refactor checkpoint then review: obtain fresh confirmation; improve only structure if needed and retain green test output.

## 4. Slice 3 — API and example sources: Red, Green, Refactor

- [x] 4.1 Red checkpoint then tests: obtain fresh confirmation; prove encoded relative paths, schema validation, Bearer token and AbortSignal through injected transport/MSW; prove sample normalization/boundaries/order/cap, portfolio/403/404, every record state and both Recife-midnight instants (T14, T16). Retain assertion-failure evidence. Tests execute and fail against the explicitly authorized minimal scaffolds; passing proof remains required in Green.
- [x] 4.2 Green checkpoint then implementation: obtain fresh confirmation; implement API functions, source interface/factories and invented fixtures, with fixed sample seller, Pitanga figures, dynamic civil dates, long name and enough matches to prove the 20 cap. Run tests and record output.
- [x] 4.3 Check every sample identity and distinctive name word against the authorized commercial XLSX sharedStrings, CSV and PDF texts using a scratchpad-only script; rename collisions and repeat until zero. Keep the script/client material outside the repo and retain aggregate counts for T29. Zero matches in the available text; three PDFs have no extractable text, explicitly recorded below.
- [x] 4.4 Refactor checkpoint then review: obtain fresh confirmation; separate matching into feature lib if needed, keep all source tests green, and record output.

## 5. Slice 4 — queries and debounce wiring: Red, Green, Refactor

- [ ] 5.1 Red checkpoint then tests: obtain fresh confirmation; test trimmed two-character enabling/300 ms debounce/Enter/maxLength, late-answer isolation, retry counts and error precedence/new-term retry with real query orchestration (T02, T03, T17, T21; T15 cache reuse). Retain valid failing assertions.
- [ ] 5.2 Green checkpoint then implementation: obtain fresh confirmation; add query options with source/input keys, selective retry and no prior-key placeholders; add the minimal page orchestration needed for these scenarios. Record the same tests passing.
- [ ] 5.3 Refactor checkpoint then review: obtain fresh confirmation; keep all prior source/query tests green and record output.
- [x] 5.4 Complete the query-only Red subcycle with explicitly authorized minimal query-option scaffolding; keep page debounce/loading/error/input scenarios in 5.1 pending until actual page wiring.

## 6. Slice 5 — search page: Red, Green, Refactor

- [x] 6.1 Red checkpoint then tests: obtain fresh confirmation; write API-mode MSW page tests for two result cards, roles/captions/seller visibility/no money, empty/19/20 results, no URL/storage data, sample notice/no requests, source failure/no fallback and cache reuse (T01, T04–T06, T15). Retain valid assertion failures.
- [x] 6.2 Green checkpoint then implementation: obtain fresh confirmation; add role-aware app source hook, search box/results/states and CustomersPage composition with transient text; wire existing /clientes createPage to user.role. Include new existing source targets in the architecture guard without duplicate Card target. Run relevant tests and record output.
- [x] 6.3 Refactor checkpoint then review: obtain fresh confirmation; keep rendering and orchestration separated without cross-feature imports, rerun tests and record output.

## 7. Slice 6 — record and routes: Red, Green, Refactor

- [x] 7.1 Red checkpoint then tests: obtain fresh confirmation; write record identity/credit/date/tabular-number/no-recompute/empty-title, all restriction combinations, focusable no-op action/description, inconsistent response, 403/404/400/500/network/retry and long-code cases (T07–T13, T21). Retain valid assertion-failure evidence.
- [x] 7.2 Red: add production-tree route tests for all permitted roles, ADMIN, visitor, current Clientes link and trailing slash (T20); replace only the Clientes placeholder-content assertion, preserving all other destination cases (T27). Existing session-cache/session-sign-out tests allow only createPage={(user) => <CustomersPage role={user.role} />} changes.
- [x] 7.3 Green checkpoint then implementation: obtain fresh confirmation; add record header/credit/overdue/new-order pieces, detail page and protected detail route using the existing customer permission, and the exact fixed Portuguese copy. Keep the action always unavailable. Run narrow and existing router/session tests, recording output.
- [x] 7.4 Refactor checkpoint then review: obtain fresh confirmation; improve structure without behavior changes, run relevant tests and record output.

## 8. Slice 7 — protected 401 and user replacement: Red, Green, Refactor

- [x] 8.1 Red checkpoint then tests: obtain fresh confirmation; write AppProviders regressions for user A/B replacement, search and record 401, empty token/cache, one replacement landing, no customer calls for 500 ms, public login 401 unchanged, and logout-401 single signed-out announcement (T18, T19). Also prove the merged ERP-status query ends the session on 401 and no mounted protected query survives/recreates after clearing. Preserve existing auth/session tests.
- [x] 8.2 Green checkpoint then implementation: obtain fresh confirmation; extract end-rejected-session and reuse it in use-portal-session, wire protected-only onUnauthorized in providers, capture user id before logout starts and use it for the announcement. Do not edit src/features/auth/.
- [ ] 8.3 Run the narrow regressions and all existing session/provider tests; if any mounted query is recreated, halt production changes, document the observed race and minimal gate/unmount choice in the specification/design before implementing it. Preserve token-before-cache-before-navigation order and record passing output.
- [x] 8.4 Refactor checkpoint then review: obtain fresh confirmation; prove repeated rejection paths are safe and prior behavior unchanged, rerun tests and retain output.

## 9. Slice 8 — browser behavior and visual evidence: Red, Green, Refactor

- [ ] 9.1 Red checkpoint then tests: obtain fresh confirmation; write customer-lookup.spec.ts using startSignedIn and web-first assertions without sleeps. Cover SELLER pitanga flow, keyboard link/Enter, credit amounts, 12 dias, focusable order description, short input, 403/404, MANAGER seller visibility and sample notice (T23), plus URL/storage assertions (T06).
- [ ] 9.2 Add list/long-name-overdue-record cases for both light/dark schemes at 390/1280 px, assert no horizontal overflow and run axe with wcag2a/wcag2aa/wcag21a/wcag21aa; save eight screenshots via testInfo.outputPath (T22). Record real failing behavior before fixes, or state explicitly if the browser scenarios already pass rather than inventing Red evidence.
- [ ] 9.3 Green checkpoint then implementation: obtain fresh confirmation; make only fixes required by failing browser assertions and copy verified screenshots into docs/changes/screenshots/add-customer-lookup/. Record test output.
- [ ] 9.4 Refactor checkpoint then review: obtain fresh confirmation; run citi-distrilux-design review in light/dark and phone/desktop, including keyboard, status glyph/text, wrapping and literal-color guards (T22, T25); rerun relevant browser tests after any change and retain output.

## 10. Consolidation, documentation and delivery

- [x] 10.1 Run citi-verify-scope; run pnpm format:check, pnpm verify (typecheck, lint, unit tests, spec validation, skills), pnpm test:coverage with existing thresholds, pnpm build and pnpm test:e2e under Node 22 with limited Vitest workers; retain real commands/outputs (T30). Use a scratchpad pnpm shim for Playwright's build/preview and clean up its own preview server.
- [ ] 10.2 Run openspec validate add-customer-lookup --strict --no-interactive and pnpm spec:validate; confirm observable WHEN/THEN scenarios map to tests for every T01–T30 row. Recheck shared-file identity (T24), placeholder removal, no forbidden auth-feature/dependency/other-repo edits and new literal-color targets (T25, T27, T29).
- [x] 10.3 After the applicable suite is green, run citi-close-change: write docs/changes/add-customer-lookup.md from docs/templates/change.md with actual results, zero sample-identity occurrences, all eight screenshots, API-mode deployment instructions and limitations; update docs/changes/README.md (T29).
- [x] 10.4 Create the global protected-401 ADR from docs/templates/adr.md (expected 0005; recheck index; renumbered to 0006 after the develop merge), link ADR-0002/0003, change and summary, and update the ADR index. Do not archive yet.
- [ ] 10.5 Prepare signed Conventional Commit(s) with [task:S1-19], then hand the reviewed SHA to a new gate-2 session. Require PASS; a later commit invalidates the verdict. Do not claim gate 2 or CI evidence without executing/observing it.
- [ ] 10.6 Run citi-prepare-pr for the develop PR with the required title; include both gate verdicts, real Red/Green/Refactor and gate outputs, CI status, the research plan (file scope, risk mitigations, scenario levels, debounce/hint decisions and zero-identity-check result), merged shared-file reuse, S1-17 shared-file provenance, session file changes, deliberate Pitanga replacement, deferred token migration, high risk, Antonio reviewer/merger and waived pre-code prompt review. Await Antonio's review and manager approval; do not impersonate either.
- [ ] 10.7 Obtain explicit user confirmation immediately before any archive operation, only after required validations/docs are complete; archive through the repository workflow only if requested.

## Test traceability

| Prompt rows        | Spec requirements                                                     | Primary slices      |
| ------------------ | --------------------------------------------------------------------- | ------------------- |
| T01, T04, T05      | Search permitted customers; Results show customer identity            | 5                   |
| T02, T03, T17, T21 | Search permitted customers; Current search and read failures          | 4, 6                |
| T06                | Search without persistence; Customer data never survives user change  | 5, 8                |
| T07, T08, T28      | Display server credit and civil dates exactly                         | 2, 6                |
| T09, T10, T11      | New orders remain unavailable; Real reads preserve contract           | 2, 6                |
| T12, T13           | Current search and read failures; Real reads preserve contract        | 2, 6                |
| T14                | Invented examples are explicit and deterministic                      | 3                   |
| T15                | Invented examples; Repeated reads reuse fresh data                    | 4, 5                |
| T16                | Real reads preserve the customer contract                             | 2, 3                |
| T18, T19           | All auth requirements; protected ERP-status regression                | 7                   |
| T20, T27           | Customer records share authorization; preserved existing destinations | 6                   |
| T22, T23           | Customer views remain readable; end-to-end search/record behavior     | 8                   |
| T24, T25           | Customer views remain readable; merged shared-file reuse              | 1, 8, consolidation |
| T26                | Invented examples source setting                                      | 1                   |
| T29, T30           | Delivery verification and provenance evidence                         | consolidation       |

The planning workflow wrote no test or production implementation. Execution status and evidence follow below. General tool permissions do not replace the per-phase checkpoints required by citi-tdd-cycle. The user explicitly requested signed commits for each phase, overriding the skill's usual no-commit workflow restriction.

## Planning validation evidence — 2026-11-29

Commands below ran with Node 22 on PATH. The installed OpenSpec binary was used directly because the npx wrapper stalled before launching it. This is planning validation only, not implementation or full-gate evidence.

```text
node_modules/.bin/openspec validate add-customer-lookup --strict --no-interactive
Change 'add-customer-lookup' is valid

node_modules/.bin/openspec validate --all --strict --no-interactive
✓ change/add-customer-lookup
✓ change/add-portal-navigation
✓ change/add-portal-sign-in
✓ change/add-portal-sign-out
✓ change/add-sales-dashboard
✓ change/erp-sync-status
✓ change/railway-build-args
Totals: 7 passed, 0 failed (7 items)
```

## Execution checkpoint — slice 1, environment Red

Started implementation with openspec-apply-change after the user's fresh request to proceed. The first executable subcycle covers the environment portion of T26, using the existing parser so Red fails on behavior assertions rather than missing imports. StatusChip, Button, debounce and architecture-target tests in task 2.2 remain pending; no scope has been dropped and that combined task is not marked complete. The merged shared helpers/Card are reused unchanged.

Tests now require the customer source default in the parsed environment and runtime environment, accept explicit example/api, and reject unknown/empty/uppercase values while naming the setting. Existing exact-default/explicit-value assertions include the new setting. No production code has changed.

Executed command (Node 22, maximum two workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/shared/lib/env/env.test.ts
```

Actual output excerpts (exit 1):

```text
src/shared/lib/env/env.test.ts (23 tests | 8 failed)
AssertionError: expected { …(5) } to deeply equal { …(6) }
-   "VITE_CUSTOMER_LOOKUP_SOURCE": "example",
AssertionError: expected { …(5) } to have property "VITE_CUSTOMER_LOOKUP_SOURCE" with value 'example'
AssertionError: expected [Function] to throw an error
Test Files  1 failed (1)
Tests  8 failed | 15 passed (23)
```

The missing setting was discarded by the schema at Red; all eight failures were expected behavior assertions, not import or fixture errors. The user then explicitly confirmed this environment subcycle's Green phase. Shared UI/debounce follow their own remaining subcycles and remain pending.

## Execution checkpoint — slice 1, environment Green

Implemented only the approved environment subcycle: source enum/default in the schema, import-meta mapping, Docker ARG/ENV, .env.example entry and README setting/deployment instructions. The source defaults to example, accepts api/example and rejects all other values. No customer UI, source hook, session or shared UI implementation is included. Tasks 2.3/2.4 remain unchecked because their shared UI/debounce portions are not yet complete.

Executed command (Node 22, maximum two workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/shared/lib/env/env.test.ts tests/delivery/dockerfile.test.ts
```

Actual output (exit 0):

```text
Test Files  2 passed (2)
Tests  24 passed (24)
```

`PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/tsc --noEmit` also exited 0 without output. Full gates, Docker image execution and browser validation are pending for consolidation; only the existing Dockerfile delivery unit test ran here, as specified by the approved task.

The user subsequently confirmed the environment Refactor phase; results follow below.

## Execution checkpoint — slice 1, environment Refactor

Reviewed the schema/default and import-meta mapping against the existing sales-dashboard setting, and checked that Docker ARG/ENV, README and .env.example use the same name/default. The two source settings are independent business switches with identical simple validation, so extracting a shared abstraction adds no useful structure. No production or test change was needed; observable behavior is unchanged. The phase commit records this review and evidence only, as requested by the user.

Executed the same narrow command again (Node 22, maximum two workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/shared/lib/env/env.test.ts tests/delivery/dockerfile.test.ts
```

Actual output (exit 0):

```text
Test Files  2 passed (2)
Tests  24 passed (24)
```

Prettier check passed on schema, environment loader/tests, README and this change's artifacts. `git diff --check` exited 0 without output. Environment subcycle is complete; the rest of slice 1 is pending. Next Red checkpoint covers StatusChip glyph/label, Button focusable unavailability/no-op and enabled callback, and debounce timing/reset/unmount behavior. Obtain fresh user confirmation before writing those tests. The setting is configured but customer screens and API/example sources are not implemented yet; this is not full S1-19 completion.

## Execution checkpoint — slice 1, shared test preparation (Red not yet proven)

The user confirmed writing the shared tests after the Refactor checkpoint. Added 18 test cases across status-chip.test.tsx (four cases: each tone's visible label/glyph and distinct glyphs), button.test.tsx (nine cases: each variant/size's enabled callback and focusable aria-disabled keyboard/pointer no-op with accessible explanation, plus no form submission), and use-debounced-value.test.ts (five cases: initial value, exact 300 ms boundary, reset on new input, generic value identity and pending timer cancellation on unmount). Only tests and this execution record changed; the real modules are not mocked or implemented.

Executed command:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/shared/ui/status-chip.test.tsx src/shared/ui/button.test.tsx src/shared/lib/use-debounced-value.test.ts
```

Actual output excerpts (exit 1):

```text
Error: Failed to resolve import "./use-debounced-value"
Error: Failed to resolve import "./button"
Error: Failed to resolve import "./status-chip"
Test Files  3 failed (3)
Tests  no tests
```

This is collection failure because the new modules do not exist, not valid behavior-based Red evidence. Task 2.2 remains incomplete. Do not claim these assertions ran or proceed to Green on this evidence. To reach assertion failures, the proposed next step is minimal real module scaffolding: StatusChip renders its label without a glyph, Button renders its native control without the final disabled behavior, and useDebouncedValue returns the incoming value immediately. Those deliberately incomplete implementations would let the actual tests exercise and reject missing behavior. Since the current Red rule disallows production edits, obtain an explicit user exception for this scaffolding before creating it; then rerun and record actual assertion failures, pause, and explain the proper Green implementation separately.

## Execution checkpoint — slice 1, shared Red proven

The user explicitly approved the proposed minimal-scaffolding exception in a new message after its explanation. Added real, deliberately incomplete modules without mocking the system under test: StatusChip renders only the label, Button forwards native button props while consuming variant/size, and useDebouncedValue immediately returns the value. These files are not wired into a customer page. Added existing StatusChip/Button targets to the literal-color guard; Card was already covered. Future feature/page targets remain pending until those files exist.

Ran the same shared-test command shown above. Actual output excerpts (exit 1):

```text
src/shared/lib/use-debounced-value.test.ts (5 tests | 4 failed)
src/shared/ui/button.test.tsx (9 tests | 4 failed)
src/shared/ui/status-chip.test.tsx (4 tests | 4 failed)
AssertionError: expected 'ab' to be ''
AssertionError: expected 'abc' to be ''
AssertionError: expected +0 to be 1
Expected the element to have attribute: aria-disabled="true"
Received: null
AssertionError: expected [] to have a length of 3 but got +0
Test Files  3 failed (3)
Tests  12 failed | 6 passed (18)
```

All 18 cases now execute. The 12 failures demonstrate missing glyphs, missing accessible unavailable-button behavior and missing debounce scheduling; six baseline cases already pass. This is assertion-based Red evidence, replacing the earlier import-only result. Do not implement Green before a fresh confirmation.

Proposed Green: distinct currentColor glyphs and label for each StatusChip tone; Button primary/secondary and md/sm styles in the approved semantic vocabulary, aria-disabled instead of native disabled, click suppression and default non-submit type while forwarding the accessible description; a generic state/effect debounce with timeout cancellation on value change and unmount. Run the same 18 tests plus environment/delivery and literal-color regressions. No customer screen, source or session behavior belongs to this Green checkpoint.

## Execution checkpoint — slice 1, shared Green

The user explicitly confirmed Green after the preceding explanation. Implemented a text label plus a distinct decorative glyph for each StatusChip tone, without palette/status colors. Button now supports primary/secondary and md/sm styles, uses aria-disabled while remaining focusable, prevents activation when unavailable, forwards its accessible description, defaults to type=button, and calls the enabled onClick normally. Its focus outline uses foreground so the inverse primary-button text color does not hide focus against the surrounding page. The generic debounce retains its previous value until the caller's delay elapses and cancels its timeout on value changes and unmount. Merged currency/civil-date/Card files remain untouched.

Executed command (Node 22, maximum two workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/shared/ui/status-chip.test.tsx src/shared/ui/button.test.tsx src/shared/lib/use-debounced-value.test.ts src/shared/lib/env/env.test.ts tests/delivery/dockerfile.test.ts tests/architecture/literal-colors.test.ts
```

Actual output (exit 0):

```text
Test Files  6 passed (6)
Tests  48 passed (48)
```

`node_modules/.bin/tsc --noEmit` under Node 22 exited 0 without output. ESLint and Prettier were run on the three changed modules. Browser/light/dark visual checks and full delivery gates are still pending; no customer screen is implemented in this phase.

Next Refactor checkpoint: review the shared controls' props/event handling and the hook's timer cleanup for unnecessary duplication and clarity, retaining the existing behavior and avoiding abstractions without a demonstrated need. Rerun the same narrow regression set and record the result. Await a fresh user confirmation before starting Refactor.

## Execution checkpoint — slice 1, shared Refactor

The user confirmed the proposed Refactor review. Reviewed mandatory StatusChip props and its centralized glyph map, Button variant/size maps, native-prop forwarding and unavailable-click suppression, and the debounce's timeout cleanup and generic value handling. Each module has one responsibility, the maps keep visual choices local, and no reusable duplication warrants extracting another layer. No production or test changes were necessary; this phase records the review and real verification only. Slice 1 is complete, with the feature/page color targets still scheduled when those files are created.

Executed the same six-file regression command as shared Green under Node 22 with at most two workers. Actual output (exit 0):

```text
Test Files  6 passed (6)
Tests  48 passed (48)
```

ESLint and Prettier checks on the three shared modules exited 0. The comparison against origin/feat/s1-17-painel-comercial for currency/civil-date helpers, their tests and Card produced no output, confirming unchanged shared files. Full gates and visual/browser verification remain pending for the finished screens.

Next checkpoint is slice 2 Red: generate customer-lookup with the existing generator, remove or rename all placeholders before committing, and write tests for the S1-18 schemas and eligibility consistency plus CNPJ formatting. Validate required fields, statuses, integer amounts/title numbers/days, civil dates, reason/status/title equivalences and reason ordering; explicitly allow received available cents that disagree with the other figures. CNPJ tests cover 14 digits with/without punctuation, unchanged invalid lengths/text and leading-zero customer codes. Obtain fresh user confirmation before starting this phase. Any minimal schema/formatter scaffolding needed to get assertion failures must be explicitly covered by that checkpoint rather than silently treating import failures as Red evidence.

## Execution checkpoint — slice 2, contract and CNPJ Red

The user confirmed this Red phase including minimal scaffolding. Ran the actual pnpm gen:feature customer-lookup script using Node 22/pnpm 12.5.1 (outside the sandbox after the sandbox could not access the pnpm cache). Deleted its placeholder API/query/component and all three generated tests. Replaced the generated types placeholder with the six planned real schema export names temporarily accepting unknown input; the formatter temporarily returns its input. These deliberately incomplete scaffolds are not used by any screen. No original generator placeholder export or test remains. Added the now-existing feature directory to the literal-color guard.

Wrote customer-lookup-schema.test.ts (106 cases), format-cnpj.test.ts (8 cases) and invented fixtures. Coverage includes each required summary/record/title field, summary field types, status/reason values, search envelope and 20-result cap, integer amounts/title numbers/days, valid and invalid calendar dates, all six consistent status/title combinations, inverted allowed values, missing/spurious/mismatched/duplicate/unordered reasons, unchanged negative or arithmetically inconsistent available cents, leading-zero codes, and masked/unmasked/invalid CNPJs.

Executed command:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/features/customer-lookup/__tests__/customer-lookup-schema.test.ts src/features/customer-lookup/__tests__/format-cnpj.test.ts
```

Actual output excerpts (exit 1):

```text
src/features/customer-lookup/__tests__/format-cnpj.test.ts (8 tests | 2 failed)
src/features/customer-lookup/__tests__/customer-lookup-schema.test.ts (106 tests | 84 failed)
AssertionError: expected true to be false
AssertionError: expected '12345678000190' to be '12.345.678/0001-90'
Test Files  2 failed (2)
Tests  86 failed | 28 passed (114)
```

All cases collect and execute; failures are behavior assertions, with no missing imports. Passing cases are baseline preservation/valid-input cases under the intentionally permissive schema scaffolding. They do not prove validation is implemented. TypeScript and ESLint checks were run separately on the scaffolds/tests; production validation and HTTP-boundary/component error handling remain pending.

Next Green checkpoint: implement the six Zod schemas and inferred types, with required identity/record/title fields, enum values, integer numbers, z.iso.date dates and a 20-summary cap. Use superRefine to reject eligibility that disagrees with status/title data, allowed/reason emptiness or contract ordering/uniqueness. Do not validate or recalculate available-credit arithmetic. Implement CNPJ masking only when exactly 14 digits are present; otherwise preserve the original input. Run the same 114 tests plus shared and architecture regressions, and commit signed. Await fresh confirmation before this implementation.

## Execution checkpoint — slice 2, contract and CNPJ Green

The user confirmed the proposed Green implementation. Replaced all permissive schema scaffolds with the real contract schemas and inferred types. The search envelope validates at most 20 complete summaries. Records extend the summary identity, require integer amounts/title numbers/days, validate due/as-of dates using z.iso.date, and reject malformed eligibility. The record refinement compares received reasons with the exact ordered reasons required by status/title presence, rejecting missing, spurious, duplicated or out-of-order entries, and checks allowed iff received reasons are empty. It does not transform the record, recalculate available cents or enforce arithmetic equality. CNPJ formatting strips non-digits for the digit count, masks exactly 14 digits and otherwise returns the original string unchanged.

Executed command (Node 22, maximum two workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/features/customer-lookup src/shared/ui/status-chip.test.tsx src/shared/ui/button.test.tsx src/shared/lib/use-debounced-value.test.ts src/shared/lib/env/env.test.ts tests/delivery/dockerfile.test.ts tests/architecture/literal-colors.test.ts
```

Actual output (exit 0):

```text
Test Files  8 passed (8)
Tests  162 passed (162)
```

Node 22 `tsc --noEmit` and ESLint for the customer-lookup feature exited 0 without output. Prettier formatted the two production files. API integration, sample data, query/page composition, browser validation and global protected 401 work remain pending.

Next Refactor checkpoint: replace repeated whole-cent and civil-date schema expressions with local centsSchema/civilDateSchema constants, following the existing sales-dashboard pattern without cross-feature imports. Keep validation messages/paths, accepted/rejected values and displayed-data preservation unchanged. Rerun the same eight-file tests and typecheck. Await fresh user confirmation before making these structural changes.

## Execution checkpoint — slice 2, contract and CNPJ Refactor

The user confirmed the proposed structural change. Extracted local centsSchema and civilDateSchema constants and reused them for the monetary fields and due/as-of dates. Title numbers and days remain separately declared integers because their meaning is not money. This follows the existing dashboard pattern without importing another feature or changing accepted data, issue messages/paths, eligibility checks, CNPJ formatting or available-credit preservation.

Executed the same eight-file regression command recorded in slice 2 Green. Actual output (exit 0):

```text
Test Files  8 passed (8)
Tests  162 passed (162)
```

Node 22 typecheck, feature ESLint, feature Prettier and git diff --check exited 0. Slice 2 is complete; HTTP integrations, samples, query/page composition, session 401 wiring and browser evidence remain pending.

Next checkpoint is slice 3 Red: tests for encoded relative API calls, Bearer authentication, schema rejection and AbortSignal forwarding/cancellation with the injected client/MSW; tests for API/example source delegation, sample normalization, search length/order/cap, seller portfolio access/403/404, Recife dates and all required example states. Include minimal source/API scaffolding only if explicitly authorized to avoid import-only failures. Sample identities will be checked with the scratchpad-only D13 script when the sample implementation exists; do not claim zero matches before actually running it. Obtain fresh user confirmation before starting this Red phase.

## Execution checkpoint — slice 3, API and example sources Red

The user confirmed this Red phase including minimal source/API scaffolds. Added customer-lookup-api.test.ts (13 cases) using real createApiClient and MSW responses, plus example-customers.test.ts (31 cases) exercising actual source factories without mocking the source. The API request spy observes the real injected client's call and does not replace it. Only HTTP and clock input are controlled externally.

API assertions cover encoded relative search/code paths, session Bearer headers, schema and caller-signal forwarding, invalid-response ApiContractError without body/log exposure, both endpoints' 400/401/403/404/500 statuses, already-aborted request cancellation, API source delegation and failure propagation without examples. Sample assertions cover every invented record/summary (including beyond the 20-result cap), no HTTP, Pitanga for all allowed roles, accent/case/whitespace/code/CNPJ matching, numeric-input-only CNPJ comparison, 2/100-character boundaries and 400 errors, alphabetical cap, fixed seller filtering, foreign/unknown 403/404, manager/finance access, both Recife-midnight instants, and required blocked/inactive/overdue/active/negative states.

Minimal real scaffolds export the final typed API/source interfaces: API reads and example methods currently reject with an explicit not-implemented error; getExampleCustomers returns an empty array. They are not wired into customer pages and provide no successful data path. The API factory only delegates to the read scaffolds. The sample source clock follows the merged dashboard pattern (a function returning milliseconds), and the role union is declared inside the feature to preserve layer boundaries.

The initial run exposed unhandled rejections caused by starting both endpoint promises before the first assertion; fixed the test to attach both assertions immediately through Promise.all. This test defect was corrected within Red before accepting evidence. Final executed command (Node 22, at most two workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/features/customer-lookup/__tests__/customer-lookup-api.test.ts src/features/customer-lookup/__tests__/example-customers.test.ts --reporter=dot
```

Actual final output excerpts (exit 1, no unhandled errors):

```text
AssertionError: promise rejected "Error: Customer search is not implemented." instead of resolving
AssertionError: expected Error: Customer search is not implemented. to be an instance of ApiContractError
Test Files  2 failed (2)
Tests  44 failed (44)
```

All 44 cases execute and fail on assertions about missing behavior/data; no missing imports remain. Typecheck and feature ESLint exited 0. Full passing API/sample evidence is pending; the sample identities do not exist yet and D13's zero-occurrence check has not been run.

Next Green checkpoint: implement both relative API calls with schemas/signals, real API delegation, and the invented sample records and matching source. Planned sample codes C9001–C9006 cover Pitanga/blocked/inactive/combined/eligible/negative states, C9999 is another portfolio, and additional invented records provide the cap/long-name/accent cases. Use Recife civil-day helpers, normalize search text, validate input length and records, and throw real ApiError 400/403/404 for example errors. Run the tests, then the scratchpad-only identity comparison against the authorized spreadsheets/PDF texts, rename any collisions and repeat before recording a zero result. Await fresh user confirmation before implementing this Green phase.

## Execution checkpoint — slice 3, API and example sources Green

The user confirmed this Green phase. Implemented the two relative client requests with schema/parameter/code encoding and caller signal, the API adapter without fallback, and 30 invented records validated through the real record schema. The sample source uses fixed seller Marina Teixeira, role-based portfolio simulation, case/accent-folded name/code matching, digit-only CNPJ matching only for numeric/punctuation input, trimmed 2–100 character validation, name sorting and a 20-result cap. Sample errors are ApiError 400/403/404. Every sample read derives dates from the supplied clock and Recife civil-day helpers. C9001 is Pitanga, C9002–C9006 cover the required status/credit cases, C9008 is the long overdue-name case, and C9999 belongs to another seller. API queries never apply this example-only portfolio filter to real data.

First ran the two new test files: 44 passed. Then ran the broader narrow regression set:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/features/customer-lookup src/shared/ui/status-chip.test.tsx src/shared/ui/button.test.tsx src/shared/lib/use-debounced-value.test.ts src/shared/lib/env/env.test.ts tests/delivery/dockerfile.test.ts tests/architecture/literal-colors.test.ts
```

Actual output (exit 0):

```text
Test Files  10 passed (10)
Tests  206 passed (206)
```

Node 22 typecheck and feature ESLint exited 0 without output. Prettier formatted changed feature files. No customer page is wired yet; query/cache/session/browser evidence remains pending.

### D13 provenance evidence

Scratchpad-only scripts export the actual getExampleCustomers output through Vite and compare full company/seller names, every distinctive name word, CNPJ digits and codes with the authorized sources. Common legal suffixes/function words and generic business descriptions are excluded only from distinctive-word checks; full names are always checked. Matching folds case/accents and uses whole-word boundaries; CNPJ matching removes punctuation from source digit text. No client text or scripts are added to the repository.

One workbook has inline cell strings without sharedStrings.xml. Updated design and script to inspect every worksheet XML as well as sharedStrings.xml when present. The initial Vite export hit a sandbox websocket restriction; the authorized rerun outside the sandbox completed and its server exited. The comparison scripts remain under /tmp/s1-19/.

Executed export and comparison:

```text
Node 22: /tmp/s1-19/export-sample-identities.mjs
Exported 30 invented identities.
python3 /tmp/s1-19/check-sample-identities.py
{"records": 30, "unique_terms": 106, "spreadsheets": 2, "csv": 1, "pdfs": 18, "textless_pdfs": 3, "source_documents": 21, "occurrences": 0, "sample_collisions": []}
```

Result: zero occurrences in the spreadsheets, CSV and available pdftotext output. **Limitation:** three PDFs have no extractable text; this check does not claim OCR or visual coverage of those images. Preserve this limitation with the zero-result evidence in the final change summary and research plan. No sample rename was required.

Next Refactor checkpoint: extract the sample's name/code/CNPJ matching predicate into feature lib so the source focuses on input validation, portfolio selection and read errors. Reuse normalizeSearch, preserve numeric-only CNPJ behavior, ordering/cap, identities and clocks, and rerun the same 206 tests plus typecheck. Obtain fresh confirmation before this structural change.

## Execution checkpoint — slice 3, API and example sources Refactor

The user confirmed this structural refactor. Extracted matchesCustomerSearch into feature lib, importing the summary type and existing normalization helper directly. The example source retains input validation, portfolio selection, sorting/capping and read errors, while name/code/CNPJ comparisons live in the predicate. Numeric-only CNPJ rules and case/accent behavior are unchanged. Neither sample identities nor dates/amounts changed, so the recorded D13 identity comparison still applies without a new extraction.

Executed the same ten-file regression command recorded in slice 3 Green. Actual output (exit 0):

```text
Test Files  10 passed (10)
Tests  206 passed (206)
```

Node 22 typecheck, feature ESLint, feature Prettier and git diff --check exited 0. Slice 3 is complete; queries, customer pages/routing, global 401 and browser verification remain pending.

Next checkpoint is slice 4 Red, beginning with query orchestration: query keys must contain source kind plus trimmed search/code; short text must not enable a search; reads must pass cancellation signals, reuse fresh cached answers and isolate different terms/codes/sources; retries must reject 400/401/403/404/contract failures and allow the app's one retry for other failures. Use the real source/API with MSW and a real query client, not mocked query hooks. Add minimal query-option scaffolding only if explicitly authorized to execute assertions. Debounce/page loading/error/late-answer integration and input-length/Enter scenarios remain part of the subsequent page-wiring portion, not silently dropped. Obtain fresh user confirmation before starting Red.

## Execution checkpoint — slice 4, query-only Red (2026-11-30)

The user confirmed the query-only Red phase including a minimal options scaffold. Added customer-lookup-queries.test.ts with 24 cases using real QueryClient/QueryObserver, real sources and MSW-controlled HTTP. The query client retains the app's one retry and 60-second stale time; only retryDelay is zeroed for deterministic fast failure tests. Deferred responses drive late-answer and cancellation scenarios without sleeping or mocking query hooks.

Cases assert exact source/input keys, trimmed requests/fresh reuse, record-code separation, API/example separation, no observed query for empty/one-character/space-padded-short input, abandoned-term isolation, zero retries for 400/401/403/404/invalid contracts on both endpoints, one retry for server/network failures, recovery after the permitted retry, and HTTP abort after query cancellation. The authorized options scaffold delegates reads/signals but deliberately uses a shared incomplete key and omits enabling/trim/retry policy. It is not wired to any app page.

Fixed a test helper's overly narrow inferred callback return type during Red; final typecheck, feature ESLint and feature Prettier pass. Executed final narrow command:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/features/customer-lookup/__tests__/customer-lookup-queries.test.ts --reporter=dot
```

Actual output excerpts (exit 1, no unhandled errors):

```text
AssertionError: expected [ 'customer-lookup' ] to deeply equal [ 'customer-lookup', 'api', …(2) ]
Expected: http://localhost:3001/api/v1/customers?search=pitanga
Received: http://localhost:3001/api/v1/customers?search=++pitanga++
Test Files  1 failed (1)
Tests  18 failed | 6 passed (24)
```

All 24 cases execute. The failures expose absent key inputs, trim/enabling and selective retry behavior; cancellation and ordinary one-retry baseline cases already pass. This proves query-only Red, not the pending page debounce/input/error scenarios of the full slice.

Next Green checkpoint: implement source-kind/input-specific keys, trimmed search request/key, enabled only for at least two trimmed characters, and a shared local retry predicate that excludes ApiError 400/401/403/404 and ApiContractError while allowing one retry otherwise. Preserve forwarded signals and the app's stale time, without adding prior-key placeholder data or persistence. Run these 24 tests plus the existing feature/shared/delivery/color regressions, then commit signed. Await fresh user confirmation before implementation.

## Execution checkpoint — slice 4, query-only Green (2026-11-30)

The user confirmed Green. Search keys include source kind and trimmed text, record keys include source kind and code, and searches shorter than two trimmed characters are disabled. Both reads forward the query cancellation signal and share a retry predicate excluding contract failures and HTTP 400/401/403/404, allowing one retry otherwise. No persistence or placeholder data was added. Page integration remains pending; tasks 5.1 and 5.2 are not complete.

Executed under Node 22 with at most two workers:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/features/customer-lookup src/shared/ui/status-chip.test.tsx src/shared/ui/button.test.tsx src/shared/lib/use-debounced-value.test.ts src/shared/lib/env/env.test.ts tests/delivery/dockerfile.test.ts tests/architecture/literal-colors.test.ts
```

Actual output (exit 0):

```text
Test Files  11 passed (11)
Tests  230 passed (230)
```

Node 22 typecheck and feature ESLint exited 0. Next Refactor: review the retry predicate and option construction for clarity without behavior changes, then rerun the same tests. Obtain fresh user confirmation before Refactor.

## Execution checkpoint — slice 4, query-only Refactor (2026-11-30)

The user confirmed Refactor. Reviewed the keys, trimmed input, cancellation forwarding and shared retry predicate. The two option functions have distinct keys and responsibilities and the predicate already centralizes the shared rule; no structural change is justified. Behavior is unchanged. The same regression command as query-only Green returned `Test Files 11 passed (11)` and `Tests 230 passed (230)`. Node 22 typecheck and feature ESLint exited 0. This completes the query-only subcycle; page wiring and its debounce/loading/error tests remain pending under tasks 5.1–5.3.

Next Red checkpoint: create tests for the search page using the actual query options, injected sources and MSW. Cover the 300 ms debounce, trimmed minimum and maximum input, Enter, stale answers, loading/error/retry and result/role/sample behavior (T01–T06, T15, T17, T21). Minimal page/source-hook scaffolds may be necessary for assertion-based Red and require explicit approval. Await a fresh confirmation before starting.

## Execution checkpoint — search page Red (2026-11-30)

The user approved this Red phase and minimal page/source-hook scaffolds. Added twelve page tests using the actual page, QueryClient, injected protected client, MemoryRouter and MSW. They cover role captions and accessible input, result identity/status/seller visibility and Bearer request, no credit in cards, 300 ms debounce and trimmed minimum/Enter/maxLength, empty/19/20 results, retry after 500, labelled example mode without customer requests, and loading. The existing query-only tests already cover abandoned answers, cache isolation and retry policy; page-level stale/error/storage and paste coverage remain pending and must be added during the page cycle, not considered complete by these tests.

The page scaffold retains its existing heading and accepts an optional role so existing routes still compile; the source-hook scaffold throws and is not called. Neither is the intended implementation. No query or hook under test is mocked; only the environment setting and HTTP are controlled.

Executed under Node 22 with two workers:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/routes/customers-page.test.tsx --reporter=dot
```

Actual output excerpts (exit 1):

```text
TestingLibraryElementError: Unable to find an element with the text: Mostrando só a sua carteira.
TestingLibraryElementError: Unable to find an element with the placeholder text of: Buscar por nome, código ou CNPJ (com ou sem pontuação)
TestingLibraryElementError: Unable to find an accessible element with the role "note"
Test Files  1 failed (1)
Tests  12 failed (12)
```

All tests collected and failed on the missing page behavior, not imports. An unused test import was removed after the run; typecheck and targeted lint were checked separately. The page, query integration and UI are not complete.

Next Green checkpoint: implement the role-aware example/API source hook with the protected client; compose a labelled controlled search with maxLength 100, 300 ms debounce and trimmed minimum; render role captions, sample notice, loading, errors/retry, empty and 20-result notices, and result cards with identity/status, seller visibility and links, using the existing shared controls and semantic colors. Wire the /clientes route with user.role and make only the authorized one-line role-prop updates to existing session tests; adjust the existing router's Clientes placeholder assertion without weakening other destinations. Preserve search only in React state and never send requests in example mode. Run the page tests and relevant router/session regressions, then commit signed. Page-level stale/error/storage and paste tests remain to be completed in the page cycle. Await fresh user confirmation before Green.

## Execution checkpoint — search page Green (2026-11-30)

The user confirmed Green. Implemented the role-aware source hook (sample mode by default; API mode uses the protected client), the controlled search UI, 300 ms debounce, trimmed minimum, maximum input length, role captions, sample notice, loading/error/retry, result cards, and 20-result notice. Seller cards omit the seller field; all cards omit credit figures. The route passes the authenticated role, and the two existing session tests now pass that role into the page. Updated the router destination assertion to check the page heading and role-appropriate caption. Added the route and source hook to the literal-color guard.

The first focused run exposed that `useQuery` with an empty disabled key still created a query-cache entry when the page mounted. To avoid recreating protected query state after a cache clear, the query component now mounts only after a valid term finishes debouncing. The router role caption assertion was also corrected for MANAGER and FINANCE.

Focused verification (Node 22, maximum two Vitest workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/routes/customers-page.test.tsx src/app/router.test.tsx src/app/session/session-cache.test.tsx src/app/session/session-sign-out.test.tsx tests/architecture/literal-colors.test.ts
```

Actual output (exit 0):

```text
Test Files  5 passed (5)
Tests  93 passed (93)
```

`PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/tsc --noEmit` exited 0. Targeted ESLint over changed TS/TSX files exited 0. Prettier wrote the changed TS/TSX files. The network-backed `npx -y pnpm@12.5.1` wrapper could not resolve `registry.npmjs.org` (EAI_AGAIN); already installed repository executables were used instead. Page-level stale-answer/error/storage and paste coverage remain pending; this Green does not complete the page slice. The next action is a Refactor review, requiring a fresh user confirmation.

## Execution checkpoint — search page Refactor (2026-11-30)

The user confirmed Refactor. Reviewed query ownership, rendering components, source selection, and feature boundaries. The only worthwhile adjustment was to pass the already selected source object into the settled-search component instead of selecting it again there. This keeps one source instance for the page render and preserves the sample/API decision and query key. No cross-feature imports were introduced and visible behavior is unchanged.

Executed focused regression command (Node 22, maximum two Vitest workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/routes/customers-page.test.tsx src/app/router.test.tsx src/app/session/session-cache.test.tsx src/app/session/session-sign-out.test.tsx tests/architecture/literal-colors.test.ts
```

Actual output (exit 0):

```text
Test Files  5 passed (5)
Tests  93 passed (93)
```

`PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/tsc --noEmit` exited 0. Targeted ESLint on `src/app/routes/customers-page.tsx` exited 0. Page-level stale-answer/error/storage and paste coverage still remain pending, so additional search-page Red work is required before moving to the customer record slice.

## Execution checkpoint — search regression coverage and record Red (2026-11-30)

After the user approved keeping the passing search tests as regression coverage and starting the record Red phase, added five additional search-page tests for transient route/storage behavior, no fallback to examples after an API failure, reuse of fresh query data, paste capped at 100 characters, and late abandoned answers. These tests pass against the search implementation; they do not represent a separate Red failure. Command:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/routes/customers-page.test.tsx
```

Actual output (exit 0):

```text
Test Files  1 passed (1)
Tests  17 passed (17)
```

For the record Red, expanded the existing production-tree router tests to cover SELLER/MANAGER/FINANCE records, available credit and overdue title display, civil dates/tabular numerals, negative server-provided available credit, all order restriction combinations and accessible no-op behavior, eligible-but-unavailable orders, invalid records, 403/404, 400 long codes, 500/network retry, ADMIN denial, visitor redirect and the trailing-slash list route. The existing Clientes destination assertion already checks the list heading and role caption; all other destinations remain asserted.

Executed command (Node 22, two workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/router.test.tsx --reporter=dot
```

Actual output (exit 1):

```text
Tests  19 failed | 51 passed (70)
```

The 19 failures are assertion failures against the current 404 route: the authorized roles cannot render the record, ADMIN is not reaching the route guard, and record UI/error assertions find no record page. The trailing-slash list case passes. There are no unresolved imports or missing fixtures. `PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/tsc --noEmit` exited 0, and `git diff --check` exited 0. No production code changed in Red.

## Execution checkpoint — customer record Green (2026-11-30)

The user confirmed Green. Added the protected `/clientes/:code` route using the same customer-list permission check, plus the record page and render-only header, credit box, overdue-title list and unavailable-order block. The page uses the injected API/example source and existing record query options. It shows the source-provided available cents verbatim, formats civil dates without timestamp parsing, maps every received restriction reason in order, keeps the order control focusable and no-op, and shows the specific 403/404 copy or the generic retry state. Example mode labels the record and does not call the customer API. The detail route is now covered by the literal-color architecture guard.

The first Green regression run exposed a test assertion that looked for the `Clientes` navigation link inside `<main>`; the menu is outside `<main>`, so the assertion was corrected to inspect the navigation region. Retry tests were made deterministic by setting zero retry delay in the router test helper. Once assertions reached the rendered record, they also showed the code/CNPJ needed `tabular-nums` on the value elements themselves; the header now applies it to each value.

Executed focused command (Node 22, two Vitest workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/router.test.tsx src/app/routes/customers-page.test.tsx src/features/customer-lookup tests/architecture/literal-colors.test.ts --reporter=dot
```

Actual output (exit 0):

```text
Test Files  8 passed (8)
Tests  275 passed (275)
```

`PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/tsc --noEmit` exited 0. Targeted ESLint on all new/changed production UI files and the literal-color guard exited 0. The next phase is Refactor review; the protected 401 slice and full verification remain pending.

## Execution checkpoint — customer record Refactor (2026-11-30)

The user confirmed Refactor. Extracted the status label/tone mapping into `customer-status-presentation.ts` and reused it in both result cards and the record header. The schema type ensures every customer status has a presentation, while labels and glyph tones remain unchanged. No observable behavior changed.

Focused regression command (Node 22, two Vitest workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/router.test.tsx src/app/routes/customers-page.test.tsx src/features/customer-lookup tests/architecture/literal-colors.test.ts --reporter=dot
```

Actual output (exit 0):

```text
Test Files  8 passed (8)
Tests  275 passed (275)
```

`PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/tsc --noEmit` exited 0. ESLint on `src/features/customer-lookup` exited 0. Prettier check on the changed status mapping and consumers exited 0. The record slice is complete; protected 401 behavior remains the next TDD slice.

## Execution checkpoint — protected 401 Red (2026-11-30)

The user confirmed the Red checkpoint. Added AppProviders integration tests for search/record 401, ERP-status 401, public login 401 and logout-401 broadcast behavior. The protected-request tests assert token removal, empty query cache, one `/entrar` navigation, the Bearer header, and no repeat customer request during 500 ms. The logout case listens on `BroadcastChannel("distrilux-session")` and asserts exactly one signed-out message with the confirmed user id after the cache is empty. Existing session-cache tests continue covering user replacement and `/me` rejection. Only test code and this record changed.

Executed Red command (Node 22, two Vitest workers):

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/providers.test.tsx --reporter=dot
```

Actual output (exit 1):

```text
Test Files  1 failed (1)
Tests  3 failed | 48 passed (51)
```

The three expected assertion failures are protected customer search 401, record 401 and ERP-status 401 remaining inside the signed-in app instead of ending the session. The public login 401 and logout broadcast assertions pass with the existing behavior; the logout test will guard the saved-user-id behavior once the protected client begins clearing the cache before `onSettled`. No import/fixture failures occurred. `PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/tsc --noEmit` exited 0. Next is Green: extract the ordered, idempotent session-ending helper, wire it only to the protected client's `onUnauthorized`, and capture the session user id before logout starts.

## Execution checkpoint — protected 401 Green (2026-11-30)

The user confirmed Green. Added `endRejectedSession`, which checks whether a token remains, discards it, clears the whole query cache, then navigates to sign-in with replace. Both the existing session-rejection effect and the protected client's onUnauthorized use this helper; the public client is unchanged. Repeated rejections after token removal have no further effect. Sign-out captures the confirmed user id before starting the logout request, so its settled callback can announce that id even after a protected 401 clears the session cache. No auth-feature files changed.

Executed under Node 22 with two workers:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/providers.test.tsx src/app/session --reporter=dot
```

Actual output (exit 0):

```text
Test Files  8 passed (8)
Tests  87 passed (87)
```

The search/record rejection cases pass their 500 ms no-additional-customer-request assertions, and the logout-401 case receives exactly one signed-out announcement with the expected user id. Existing session and sign-out regressions pass. Typecheck and targeted ESLint on the four changed production files exited 0; git diff --check exited 0. Full cache-race and user-replacement traceability still needs the consolidation audit under task 8.3; the passing narrow tests are not full delivery evidence. Next is the Refactor checkpoint.

## Execution checkpoint — protected 401 Refactor (2026-11-30)

The user confirmed Refactor. Reviewed the synchronous token-before-cache-before-navigation sequence, the token guard for repeated unauthorized responses, the protected-only callback, and the saved user id across logout settlement. The helper already centralizes rejection handling; sharing it with ordinary sign-out would conflate its token guard with the unconditional sign-out cleanup. No structural edit was justified, so production behavior and tests remain unchanged. This phase records the review only.

Repeated the focused regression command under Node 22:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/providers.test.tsx src/app/session --reporter=dot
```

Actual output (exit 0):

```text
Test Files  8 passed (8)
Tests  87 passed (87)
```

This confirms existing regression assertions, including protected customer/ERP rejection, public login rejection, and logout announcement. Direct concurrent-rejection assertions, user A/B customer-data isolation and the full post-clear cache audit remain for the traceability check in 8.3; no claim of complete T18/T19 evidence is made here. Browser accessibility/layout verification, screenshots and consolidation are still pending.

## Execution checkpoint — post-clear cache Red (2026-11-30)

The user approved complementary Red coverage. Extended the AppProviders rejection cases to retain the actual cleared QueryClient and inspect its complete cache 500 ms after navigation. Added a direct cleanup regression proving token removal precedes cache-removal events and two consecutive rejections navigate exactly once.

Command under Node 22:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/providers.test.tsx src/app/session/end-rejected-session.test.ts --reporter=dot
```

Actual result (exit 1):

```text
Test Files  1 failed | 1 passed (2)
Tests  2 failed | 50 passed (52)
```

Both failures are valid post-clear-cache assertions: after search/record rejection, the cache contains a recreated disabled `["auth", "session"]` query with undefined data. No additional customer request occurs, but the whole-cache-empty invariant is violated. Consecutive cleanup/token ordering passes. Production code is untouched. Task 8.3 remains pending. Before Green, update the design/specification with the observed session-query recreation and the selected unmount/cleanup strategy, as required by task 8.3 and the SDD rules. Customer A/B isolation still needs additional coverage.

## Execution checkpoint — post-clear cache Green (2026-11-30)

The user approved Green. Updated design.md before production edits to record the observed disabled auth/session recreation and the selected exact-key cleanup. The session hook now removes that empty session query in an effect whenever no token remains, including subsequent renders on the public sign-in page. It leaves the existing token-first global cleanup intact and does not clear unrelated public query/mutation state.

Executed under Node 22:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/providers.test.tsx src/app/session --reporter=dot
```

Actual output (exit 0):

```text
Test Files  9 passed (9)
Tests  88 passed (88)
```

The whole-cache assertions now pass 500 ms after customer rejection, with no additional customer request. Consecutive rejection and cleanup-order regression also pass. Typecheck, targeted ESLint and strict OpenSpec validation exited 0. Refactor confirmation remains pending; the separate customer user A/B isolation case and full delivery checks are not yet complete.

## Execution checkpoint — post-clear cache Refactor (2026-11-30)

The user confirmed Refactor. Reviewed the exact-key removal, its token guard, and its execution after every render. The effect intentionally has no dependency array: the disabled observer may recreate the empty entry during a later render while the token remains absent. Adding a token-only dependency would skip that cleanup. No additional abstraction is warranted for this single operation, and production code remains unchanged.

Repeated focused command under Node 22:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/providers.test.tsx src/app/session --reporter=dot
```

Actual output (exit 0):

```text
Test Files  9 passed (9)
Tests  88 passed (88)
```

Post-clear cache and consecutive-rejection regressions remain green. This completes the complementary cache cycle. Customer A/B data isolation, browser checks and full verification are still pending; task 8.3 remains open until its complete traceability audit.

## Execution checkpoint — customer user replacement regression (2026-11-30)

The user approved the customer A/B isolation test. Added an AppProviders/MSW scenario: A loads a record, signs out, B signs in as SELLER, sees an empty search input, and opens the same record code with B's response held pending. The test verifies A's name and available figure are absent after sign-out and while B's response is pending, the request authorizations are exactly token-a then token-b, and releasing the response shows only B's customer name. No production changes were necessary; this is passing regression coverage rather than Red evidence.

Executed under Node 22:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/providers.test.tsx -t "isolates customer" --reporter=dot
```

Actual output (exit 0):

```text
Test Files  1 passed (1)
Tests  1 passed | 51 skipped (52)
```

Targeted ESLint exited 0. Browser tests, screenshots and the remaining requirement-to-test audit still remain pending. This test checks the key intermediate states, not every transient DOM mutation.

## Execution checkpoint — browser regression evidence (2026-11-30)

The user approved the Playwright phase. Added six browser tests: SELLER keyboard search/record flow, MANAGER seller visibility, and list/long-name-overdue record checks in light/dark at 390/1280 px. The flow checks sample notice, minimum input, exact record URL, credit figures, overdue days, focusable unavailable order description, no-op Enter, browser storage keys, foreign/unknown code messages and no customer HTTP requests in example mode. Each viewport/theme case runs axe and checks document width for both screens, then writes screenshots via testInfo.outputPath.

Command under Node 22 with the scratchpad pnpm shim:

```sh
PATH="/tmp/s1-19/bin:$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/playwright test e2e/customer-lookup.spec.ts
```

The sandbox could not start the preview; the same command ran with escalation for local preview/Chromium. Actual output (exit 0):

```text
6 passed (18.8s)
```

The configured webServer built the application before preview. All eight axe runs returned zero violations under wcag2a/wcag2aa/wcag21a/wcag21aa, and all eight no-horizontal-scroll assertions passed. The eight PNGs were copied into docs/changes/screenshots/add-customer-lookup/. Inspected the 390 dark record and 1280 light list visually; no clipping observed. Targeted e2e ESLint exited 0. All scenarios passed existing production code, so this is browser regression evidence rather than fabricated Red evidence. Full design review, final test traceability audit and full-suite verification remain pending.

## Execution checkpoint — visual and traceability review (2026-11-30)

The user approved the review. Inspected all eight committed list/record screenshots at 390/1280 px in both schemes, read citi-distrilux-design and its web reference, and compared the implementation with the explicitly approved D9/D18 exception. The v2 migration remains deferred: foreground/background/currentColor and opacity are used, fonts and radii remain the existing project defaults, and no new token was invented or rounded. Status uses a glyph and text; the available amount is prominent; long names and overdue details remain visible without clipping in these screenshots. Browser keyboard/axe/overflow evidence is recorded above. No production code changed during this review.

Visual polish observations: customer-results-list.tsx repeats the company name as the Card heading and the company-name link; customer-record-header.tsx lets the status pill stretch across the grid. Neither blocks the tested flow, but both should be addressed in the next UI refinement. Existing blue navigation classes remain outside scope under D9. A complete owner-skill review at 320 px, 200% zoom and with a screen reader was not performed; do not describe this limited screenshot/code audit as holistic accessibility approval.

Traceability gaps found before final gates:

- T13: schemas/API tests reject malformed payloads, but page tests do not exercise every specified malformed search/record body and assert generic copy, absence of partial content and no response-body logging.
- T17: the page tests retry an initial failed search and isolate late answers, but do not yet prove that changing from successful results to a failed new term removes the old list and retries the current term.
- T11: page integration tests cover one inconsistency; the other listed combinations are covered at schema level, not individually through rendered error states.
- T07/T08: the record uses permitted stacked title rows; complete assertions for received identity fields, ordered credit labels, all title labels, both civil-date boundary cases and money tabular numerals still need tightening.
- T15: fresh-record reuse is proved by query tests, not a repeated mounted record navigation. Source-hook tests use api/example correctly; remaining page-level reuse traceability should be explicit.
- T18: A/B isolation is checked at meaningful pending/success states, not at every DOM mutation as the prompt requests.
- T19: consecutive cleanup is directly tested, but truly overlapping protected rejections and replacement history semantics need explicit assertions.
- T29/T30: final docs/ADR, full validation/coverage/e2e outputs, independent gate 2, PR and CI evidence remain pending.

The existing checked slice tasks describe completed implementation checkpoints, not proof that every T01–T30 subassertion is done. Leave consolidation/traceability tasks open until these gaps are closed. No new test run was required for this documentation-only review; the latest browser evidence remains six passing tests and eight screenshots.

## Execution checkpoint — malformed-response and new-term failure regressions (2026-11-30)

The user approved additional page coverage. Search-page tests now exercise missing CNPJ, unknown status and non-array results through MSW and assert the generic error, no partial cards, exactly one request and no console log/info/warn/error/debug calls. Record route tests exercise invalid civil date, fractional credit, missing newOrder, blocked-but-allowed, inactive reason on active status and overdue titles without reasons. They assert generic copy, no identity/figures/order action/release message, one request and no console calls. A separate successful-search/new-term-500/retry case proves the old list disappears, retry uses the current term and no storage is written.

Executed under Node 22:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/router.test.tsx src/app/routes/customers-page.test.tsx --reporter=dot
```

Actual result (exit 0):

```text
Test Files  2 passed (2)
Tests  97 passed (97)
```

All added scenarios pass existing production code; this is regression coverage, not Red evidence. T11/T13/T17 page gaps identified in the prior audit are now addressed by these cases. Typecheck and targeted ESLint exited 0. Remaining audit items and full gates remain pending. No production behavior changed.

## Execution checkpoint — customer visual refinement (2026-11-30)

The user approved removing duplicate company names and limiting the record chip width. Result cards now render one heading containing the company-name link, using the same surface classes as before. The record header aligns the status chip to its content. Shared Card remains unchanged and is reused for record surfaces.

An initial whole-card link attempt triggered axe label-content-name-mismatch in all four viewport/theme cases (4 failed, 2 passed). Corrected that regression by keeping the link inside the single visible heading rather than labelling a link containing all customer details. No accessibility assertion was weakened. After correction, focused search/color tests returned 27 passed (2 files), targeted ESLint exited 0, and the Playwright command below returned 6 passed (19.9s):

```sh
PATH="/tmp/s1-19/bin:$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" node_modules/.bin/playwright test e2e/customer-lookup.spec.ts
```

The webServer rebuilt and typechecked the app. All eight axe/overflow checks pass. Replaced all eight committed screenshots with the current output and visually inspected the 390 light list and 1280 dark record to confirm the duplicate heading and stretched chip are resolved. Final verification and remaining test traceability are pending.

## Consolidation validation and documentation (2026-11-30)

The user approved continuing with final coverage review, gates and documentation. Applied citi-verify-scope against develop and citi-close-change after the full suite passed. Node 22 and `/tmp/s1-19/bin` were on PATH. The sandbox pnpm wrapper lacked access to its cached package (ENOTCACHED), so gates ran with escalation; no dependency or lockfile was changed.

Actual results, each exit 0:

- `pnpm format:check`: All matched files use Prettier code style!
- `pnpm verify`: 55 test files, 652 tests passed; seven OpenSpec changes valid; skills check passed.
- `pnpm build`: 265 modules transformed; built in 312ms.
- `pnpm test:coverage --maxWorkers=2`: 652 passed; statements 97.83%, branches 95.22%, functions 97.29%, lines 98.27%; thresholds unchanged.
- `pnpm test:e2e`: 71 passed (58.0s), including six customer tests.
- Shared currency/civil-date helpers/tests and Card diff against the S1-17 ref: no output.

Logs remain in the session scratchpad as final-format.log, final-verify.log, final-build.log, final-coverage.log and final-e2e.log. Wrote the change summary from the required template, linked eight screenshots and disclosed sample-scan limitations. Created a proposed ADR (then numbered 0005, now 0006) for the cross-cutting protected-request invariant already authorized in the task and updated both indexes. No archive operation occurred. The final subassertion audit, independent gate 2, PR and CI remain pending; full green gates do not make those steps complete.

## Final acceptance audit — 2026-11-30, SHA 4ef0e4c

This is the author's acceptance audit requested by the user, not independent gate 2. Compared the approved T01–T30 table with the implementation, current tests and recorded local outputs. No production or automated test changed during this audit. “Partial” means some requested subassertions lack direct evidence even when the underlying behavior is implemented.

| Row | Evidence                                                                                               | Assessment                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T01 | customers-page tests: two cards, auth header, identity, no credit, seller visibility                   | Covered except INATIVO rendered-card assertion (schema covers it)                                                                                               |
| T02 | page fake timers and shared debounce tests                                                             | Partial: trimmed final abc is proved; standalone trimmed ab, clearing after a previous result and all specified input transitions need explicit page assertions |
| T03 | page late-response test and query isolation tests                                                      | Covered for final visible answer; cancellation prevents the old response replacing it                                                                           |
| T04 | page 0/19/20 parameterized tests                                                                       | Covered                                                                                                                                                         |
| T05 | page role/caption/input tests                                                                          | Covered                                                                                                                                                         |
| T06 | page MemoryRouter/storage test plus browser search-to-record flow                                      | Covered for observed route/storage states                                                                                                                       |
| T07 | router record cases and browser figures                                                                | Partial: identity field labels/values, ordered credit rows and all stacked-title labels are not fully asserted                                                  |
| T08 | router inconsistent/negative available, one civil date, singular day, empty titles and numeric classes | Partial: second boundary date and explicit classes on every money element need assertions                                                                       |
| T09 | router restriction matrix; shared Button; browser keyboard flow                                        | Core behavior covered; received reason order in DOM and focus for each restriction combination are not independently asserted                                   |
| T10 | eligible record and shared Button tests                                                                | Core unavailable copy/description covered; eligible record click side effects need a direct assertion                                                           |
| T11 | six malformed/inconsistent record integration cases plus schema matrix                                 | Covered                                                                                                                                                         |
| T12 | router 403/404, long-code 400, 500/network retry                                                       | Partial: generic 400 retry-to-success has no direct integration case                                                                                            |
| T13 | malformed search and record integration matrix with console spies                                      | Covered                                                                                                                                                         |
| T14 | example source unit suite                                                                              | Covered                                                                                                                                                         |
| T15 | page example/API behavior, repeated search and query record reuse                                      | Partial: repeated mounted record navigation should directly prove one request                                                                                   |
| T16 | API/MSW relative paths, encoding and AbortSignal tests                                                 | Covered                                                                                                                                                         |
| T17 | successful search then new-term failure/retry page test                                                | Covered                                                                                                                                                         |
| T18 | AppProviders A/B pending-response test                                                                 | Partial: checks key states, not every DOM mutation before B answers                                                                                             |
| T19 | protected search/record/ERP tests, helper repeated rejection, public login and logout broadcast        | Partial: reads reject on initial load, rather than after cached customer data; truly overlapping requests and replace history are not directly asserted         |
| T20 | production router role/ADMIN/visitor/trailing-slash tests                                              | Core route guard covered; explicit ADMIN customer-request counter absent                                                                                        |
| T21 | pasted max length and rejected long-code route tests                                                   | Covered                                                                                                                                                         |
| T22 | six browser tests; eight screenshots, axe/overflow checks                                              | Covered at required widths/themes                                                                                                                               |
| T23 | SELLER keyboard flow and MANAGER visibility browser tests                                              | Covered                                                                                                                                                         |
| T24 | byte-identical shared diff, StatusChip/Button tests                                                    | Covered                                                                                                                                                         |
| T25 | literal-color guard with feature/pages/source/shared targets and injected failures                     | Covered                                                                                                                                                         |
| T26 | environment/delivery tests and configuration docs                                                      | Covered                                                                                                                                                         |
| T27 | updated customer destination assertions; full existing suites pass                                     | Covered                                                                                                                                                         |
| T28 | formatter unit suite; schema leading-zero preservation                                                 | Covered                                                                                                                                                         |
| T29 | strict OpenSpec, summary/index/screenshots, sample identity scan                                       | Partial: three PDFs have no extractable text; no full zero-match claim for those files. PR research plan remains pending                                        |
| T30 | local format/verify/coverage/build/71 e2e pass                                                         | Partial: PR/CI run has not happened                                                                                                                             |

Prioritize T18/T19 security-observation gaps, then close the exact record/search integration subassertions before requesting gate 2. The three textless PDFs require a separate permitted read/verification method or an explicitly accepted limitation. No private client text should enter repository artifacts. The PR checklist is met for layering, runtime validation, source/input query keys, public settings and documented environment; full acceptance traceability and independent review remain unmet. Passing coverage percentages do not establish those missing assertions.

## Acceptance follow-up — loaded-data rejection and overlapping reads (2026-11-30)

The user approved complementary session tests. The A/B test now observes subtree mutations from the sign-in page through B's delayed record answer, collecting any reappearance of A's company/available figure. Added a loaded-record refresh rejection through the actual QueryClient and a held pair of customer/ERP requests released together with 401. The latter asserts one clear, one sign-in landing, REPLACE history, empty cache after 500 ms and no further reads. The loaded-record case asserts customer data disappears and the cache remains empty. Production code is unchanged.

Node 22 commands/results:

```text
vitest run --maxWorkers=2 src/app/providers.test.tsx -t "previously loaded|overlapping|isolates customer" --reporter=dot
3 passed | 51 skipped (54)

vitest run --maxWorkers=2 src/app/providers.test.tsx --reporter=dot
54 passed (54)
```

The full file passed before an observational spy was rewritten to avoid ESLint's no-this-alias rule; the focused three scenarios passed again after that rewrite. Typecheck passed, and targeted ESLint passed after the rewrite. The MutationObserver samples browser mutation delivery states; it is not a recording of arbitrary synchronous intermediate JavaScript execution. Existing rejection tests still cover one automatic landing and no customer requests after clearing. These additions close the identified loaded-data/overlap and DOM-observation gaps for T18/T19 at the stated observation level, without claiming fresh full-gate/CI evidence. Remaining record/search/cache subassertions and textless-PDF checks still need completion.

## Acceptance follow-up — record/search assertions and image-only PDFs (2026-11-30)

The user approved the remaining assertions and textless-PDF review. Added assertions for ordered credit labels, money tabular numerals, received identity fields, stacked title labels, both 01/12 and 30/11 dates, eligible-order activation, mounted record reuse after list navigation, generic 400 retry-to-success, inactive result presentation and a settled space-padded search followed by clearing. No production change was needed.

Node 22 command:

```sh
PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH" VITEST_MAX_WORKERS=2 node_modules/.bin/vitest run --maxWorkers=2 src/app/router.test.tsx src/app/routes/customers-page.test.tsx --reporter=dot
```

Actual output (exit 0): 2 files passed; 100 tests passed. Typecheck and targeted ESLint exited 0. These passing regressions address the corresponding T01/T02/T07/T08/T10/T12/T15 audit gaps. Exact full-table traceability still needs independent review; latest full-gate counts predate these additional tests.

Tesseract is unavailable. Rendered all three image-only PDFs using pdftoppm into the session scratchpad: page counts 1, 1 and 2. Visually read all four pages and compared identity-bearing names/CNPJs/codes against the invented samples; no sample identity collision observed. This is a separate manual visual check, not an OCR/automated zero-occurrence result. Automated extraction remains 0 matches in readable source text with 3 image-only PDFs. No client document content or rendered source image is committed. The change summary now distinguishes these two evidence types.

## Gate-2 T20 correction — 2026-11-30

Independent gate 2 returned FAIL for `af5f090`: the ADMIN record test used example mode and did not count customer requests; the list route also needed an explicit case. Replaced that single test with API-mode cases for `/clientes` and `/clientes/C9001`. Both install MSW handlers counting customer search and record requests and assert the access-denied heading, no customer identity and zero requests. This closes the T20 evidence gap in the historical audit above. Existing authorization behavior and production code are unchanged; these are passing regression tests, not Red-phase evidence.

Actual Node 22 / pnpm 12.5.1 outputs with `VITEST_MAX_WORKERS=2` (all exit 0):

```text
pnpm exec vitest run src/app/router.test.tsx -t 'denies ADMIN access'
Test Files 1 passed (1)
Tests 2 passed | 77 skipped (79)

pnpm format:check
All matched files use Prettier code style!

pnpm verify
Test Files 55 passed (55)
Tests 658 passed (658)
Totals: 7 passed, 0 failed (7 items)
Skills check passed.

pnpm test:coverage
Test Files 55 passed (55)
Tests 658 passed (658)
Statements 97.7%; branches 95.02%; functions 97.29%; lines 98.13%.

pnpm build
265 modules transformed
built in 494ms
```

Verify and coverage ran outside the sandbox to allow the existing skills test to spawn `git`. The earlier gate-2 e2e result remains 71 passed; no UI, production route or delivery change required another browser run for this correction. Updated the change summary with current results and retained its historical validation evidence. No new ADR is warranted for test coverage of an existing authorization invariant. Commit and independent gate-2 rerun remain pending; the recorded FAIL still covers only `af5f090`.

## Gate-2 T19 correction — loaded search rejection — 2026-11-30

The second independent gate-2 review found that the search path's 401 test started with an empty result state. Added an AppProviders integration regression that first loads a customer result, then invalidates the live customer search query so its next request returns 401. It verifies the prior result link disappears, the token and cache clear, navigation reaches sign-in exactly once with `REPLACE`, and no extra search request occurs for 500 ms. The test passed on the existing implementation, so this is regression coverage and not fabricated Red evidence. Production code is unchanged.

Actual Node 22 / pnpm 12.5.1 output:

```text
pnpm exec vitest run src/app/providers.test.tsx -t 'removes previously loaded customer results'
Test Files 1 passed (1)
Tests 1 passed | 54 skipped (55)

pnpm exec vitest run src/app/providers.test.tsx
Test Files 1 passed (1)
Tests 55 passed (55)

pnpm exec prettier --check src/app/providers.test.tsx
All matched files use Prettier code style!
```

Full third-round gates and independent review remain pending.

## Review fix 4.1 — record heading and way back: Red (2026-11-30)

The project manager's review found that a record in the 403, 404 or generic failure state showed only a sentence, with no page heading and no way back. Updated the requirement "Display server credit and civil dates exactly", the scenario "Record failure messages and retry", added "Heading and way back while loading" and recorded the decision in design.md before testing. Added four router tests (HTTP 403, 404 and 500, plus loading followed by the loaded record). No production code changed.

```sh
pnpm exec vitest run --maxWorkers=2 src/app/router.test.tsx -t 'way back'
```

Actual output excerpts (exit 1):

```text
× keeps a page heading and a way back when the record fails with HTTP 403
× keeps a page heading and a way back when the record fails with HTTP 404
× keeps a page heading and a way back when the record fails with HTTP 500
× keeps one heading and one way back from loading to the loaded record
AssertionError: expected [] to deeply equal [ 'Ficha do cliente' ]
Tests  4 failed | 79 skipped (83)
```

## Review fix 4.1 — record heading and way back: Green (2026-11-30)

The record page now renders the `← Clientes` link once, outside the record header, in every state. Loading and failure states show `Ficha do cliente` through the existing PageHeading; a loaded record keeps the company name as its only h1. The link was removed from the record header component. Error-first priority is unchanged.

```sh
pnpm exec vitest run --maxWorkers=2 src/app/router.test.tsx
```

Actual output (exit 0):

```text
Test Files  1 passed (1)
Tests  83 passed (83)
```

## Review fix 4.2 — results stay while typing: Red (2026-11-30)

The review found that every keystroke replaced the results with `Carregando…`. Updated the requirement "Current search and read failures take precedence", added the scenarios "Previous results stay while the next search is pending" and "A refined search fails", and replaced the "do not retain another key's data" decision in design.md before testing. The existing loading test now covers the first search only. No production code changed.

```sh
pnpm exec vitest run --maxWorkers=2 src/app/routes/customers-page.test.tsx src/app/providers.test.tsx -t "updating|on screen|refined|abandoned|refinement"
```

Actual output excerpts (exit 1):

```text
× keeps the last results, marked as updating, until the next answer
× keeps the 20-result notice with the results that are on screen
× never shows the late answer of an abandoned refinement
Tests  3 failed | 3 passed | 76 skipped (82)
```

The three failures are the new behavior. The other three cases already pass and are regression guards, not Red evidence: the earlier abandoned-answer test, a refined search failing with 500 (also while retrying), and a refined search returning 401 over earlier results (session ends and the cache stays empty).

## Review fix 4.2 — results stay while typing: Green (2026-11-30)

The search page now keeps the last term that answered and observes only that term and the current one. While the next search is pending the results stay, the list is `aria-busy` and a status reads `Atualizando…` in the gap above the list. A first search still shows `Carregando…`; short text unmounts the results; a failure forgets the kept term, so removed results do not return. One test defect was fixed here: the test's own route probe is an `<output>`, which has an implicit status role, so the status is now located by its text.

```sh
pnpm exec vitest run --maxWorkers=2 src/app/routes/customers-page.test.tsx src/app/providers.test.tsx src/app/router.test.tsx src/app/session tests/architecture
```

Actual output (exit 0):

```text
Test Files  13 passed (13)
Tests  212 passed (212)
```

## Review fix 4.3 — record 400 reads as not found: Red (2026-11-30)

The review found that a code the server rejects with 400 showed the generic error with a retry that could never succeed. Updated the scenarios "Record failure messages and retry" and "Invalid long code fails safely" and design.md before testing; 400 left the retryable list. No production code changed.

```sh
pnpm exec vitest run --maxWorkers=2 src/app/router.test.tsx -t "specific customer message|65-character|500 failure"
```

Actual output excerpts (exit 1):

```text
× shows the specific customer message for HTTP 400
× shows not found, without retry, for a 65-character code the API rejects
Tests  2 failed | 3 passed | 78 skipped (83)
```

## Review fix 4.3 — record 400 reads as not found: Green (2026-11-30)

A record 400 now shows `Cliente não encontrado.` without a retry action.

```sh
pnpm exec vitest run --maxWorkers=2 src/app/router.test.tsx
```

Actual output (exit 0):

```text
Test Files  1 passed (1)
Tests  83 passed (83)
```

## Review fix 4.4 — small adjustments (2026-11-30)

`CustomersPage` now requires `role`; the record page merges its imports and uses relative app paths; the search field hides Chrome's native clear button; the invented names carry Portuguese accents. The scenario "Sample search normalization and boundaries" now states the accents. Accent tests failed before the data changed:

```text
× matches an accented search against the accented invented company
× finds the accented invented name when typed without accents
Tests  2 failed | 30 passed (32)
```

After the change, `vitest run src/features/customer-lookup src/app tests/architecture`: `Test Files 25 passed (25)`, `Tests 480 passed (480)`.

Sample identity provenance, rerun on the two commercial spreadsheets (shared and inline strings) and titulos.csv, counting only: all seven accented invented names (the numbered Ateliê Quila series checked by its stem) have **0** occurrences, with and without accents, as do the words Jatobá, Cambará, Instalações, Soluções, Iluminação, Ateliê and Extensão. **Two generic trade words are not zero:** "Elétrica" occurs in 13 and 44 cells of the two spreadsheets and "Comércio" in 1 cell. They are generic business descriptions, which the original check already excluded from the word-level comparison while always checking full names. The PDFs were not rescanned: the original accent-folded comparison already covers these spellings.
