## 1. SDD

- [x] 1.1 Validate the change artifacts against both affected capability specs and confirm the notices API contract before implementation.
- [x] 1.2 Keep `openspec/changes/show-renewed-contract-situation` untouched.

## 2. Red

- [x] 2.1 Add setting tests for `VITE_NOTICES_SOURCE` default, accepted value, and rejection of unknown values.
- [x] 2.2 Add schema, source, sample-data, destination allow-list, and query tests for contract-kind selection, server order, and invalid responses.
- [x] 2.3 Add manager contracts-page and seller customer-page integration tests for notices, source-mode matching, sample labels, zero notices, failure isolation, and session changes.
- [x] 2.4 Add navigation count tests for role, API-only behavior with matching contract source, accessible name, drawer, shared query, and failed refetch behavior.
- [x] 2.5 Add Playwright and axe coverage for manager and seller sample strips at phone and desktop widths in light and dark schemes.
- [x] 2.6 Run each narrow test group and retain failing Red output before production changes.

## 3. Green

- [x] 3.1 Implement the notices environment setting, sample/API sources, Zod response schema, example notices, destination allow-list, and query options.
- [x] 3.2 Implement the contract notice strip and compose it on `/contratos` and seller `/clientes` only when source modes match.
- [x] 3.3 Add an API-backed MANAGER-only Contracts count and accessible badge to desktop and drawer navigation.
- [x] 3.4 Add the setting to `.env.example`, Docker build/runtime args, Playwright config, and README with rollout conditions.
- [x] 3.5 Run the same narrow tests and retain passing Green output.

## 4. Refactor

- [x] 4.1 Review UI against `citi-distrilux-design` in both themes and confirm wrapping, semantic status labels, and token usage.
- [x] 4.2 Refactor only while preserving the specified ordering, failure isolation, source matching, and link policy; rerun affected tests.

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `VITEST_MAX_WORKERS=2 pnpm verify`, `VITEST_MAX_WORKERS=2 pnpm test:coverage`, `pnpm build`, and `pnpm test:e2e`; retain real outputs.
- [x] 5.2 Run `openspec validate --strict` and check the final diff for scope, sample-data privacy, and unchanged unrelated active changes.
- [x] 5.3 Prepare the change summary and PR research plan, including the S3-09 dependency, #55 overlap, source-mode decisions, and why detail text is not composed.
