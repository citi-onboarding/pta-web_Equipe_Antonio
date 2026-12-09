## 1. SDD

- [x] 1.1 Write proposal, design, the `document-triage` and `portal-navigation` deltas and this task list; run `openspec validate confirm-contract-proposal --strict`
- [x] 1.2 Map every scenario of both deltas to a test (task folder `S3-07-prompt.md`, section 6) and pass the independent prompt review (Gate 1)

## 2. Red — the developer writes the tests first

- [x] 2.1 Shared helpers: `parseReaisToCents`, `formatCentsForInput` and `daysBetween` tests (accepted forms, refused forms, inclusive limits)
- [x] 2.2 Contract and transport: Zod schemas and the four `api/*.ts` functions against MSW (routes, method, no body or only allowed fields, `Authorization`, answers outside the contract, 204)
- [x] 2.3 Sample data: the `CF-2026-090` triage and proposal pass the schemas; sample confirmation and discard follow the API rules and keep the decision
- [x] 2.4 Form checks and refusal mapping (local rules, four known refusals, general messages)
- [x] 2.5 Detail page: `Propor cadastro` eligibility by role, type, customer, status and source kinds; pending, double activation, failures, note text
- [x] 2.6 Proposal page: fields, excerpts, calculated mark, empty values, inert markup, time zone, unreadable and decided states, missing parameter
- [x] 2.7 Confirmation: payload, conversions, limits, double activation, success navigation with contract list refetch, server refusals, `409` decided, uncertain failures, nothing logged or stored
- [x] 2.8 Discard: confirmation step, cancel, success notice, failure
- [x] 2.9 Route access by role and visitor; session ends while waiting
- [ ] 2.10 Run each Red and record the failing assertion (not an import or environment failure)

## 3. Green

- [x] 3.1 Implement the shared helpers
- [x] 3.2 Implement schemas, API functions, source operations and sample data
- [x] 3.3 Implement queries/mutations, the form component and the refusal mapper
- [x] 3.4 Compose the detail page action, the proposal page and the route in `src/app`

## 4. Refactor

- [x] 4.1 Remove duplication without changing behavior; keep components rendering only and hooks orchestrating
- [x] 4.2 Review the interface with `citi-distrilux-design` in light and dark color schemes at 390 px and 1280 px

## 5. Consolidation

- [x] 5.1 Add the Playwright + axe keyboard flow for the sample proposal at 390 px and 1280 px in both schemes
- [x] 5.2 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`; record the output
- [x] 5.3 Write `docs/changes/confirm-contract-proposal.md` from `docs/templates/change.md` and evaluate an ADR
- [x] 5.4 Run `openspec validate confirm-contract-proposal --strict` again

## 6. Review follow-up (Alam, 2026-12-08)

- [x] 6.1 Red: going back after confirming or discarding shows the decision, not the pending form; the 30-day default notice is checked locally; phone keyboards for number fields
- [x] 6.2 Green: record the decision in the proposal query, check the default notice, set `inputMode`
