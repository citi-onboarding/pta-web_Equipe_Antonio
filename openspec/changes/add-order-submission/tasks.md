## 1. SDD

- [x] 1.1 Check the submit, retry and detail contract in the back-end `openapi.json`
- [ ] 1.2 Developer reviews proposal, spec delta, design and tasks
- [ ] 1.3 Load `citi-distrilux-design web` before writing interface code

## 2. Cycle A: transport, removed notice, contract (T02, T17)

- [x] 2.1 Red: the developer writes tests for `ApiError.headers`, the absent not-sent notice, the submission schemas and the submit and retry requests
- [x] 2.2 Green: add the headers, remove the notice, add the schemas, `submit-order.ts` and `retry-order.ts`
- [x] 2.3 Refactor with tests green

## 3. Cycle B: outcomes and sample orders (T15)

- [x] 3.1 Red: the developer writes tests for the outcome mapping and the sample source
- [x] 3.2 Green: add `submission-problems.ts` and the sample submit and retry
- [x] 3.3 Refactor with tests green

## 4. Cycle C: sending from the page (T01, T03, T05-T10, T12, T14, T18, T19)

- [x] 4.1 Red: the developer writes integration tests of the order route
- [ ] 4.2 Green: submission hook and lock, send panel, credit block notice, price review, route composition
- [ ] 4.3 Refactor with tests green

## 5. Cycle D: follow-up and unsaved quantities (T04, T11, T13)

- [ ] 5.1 Red: the developer writes tests for polling, the being-sent follow-up, poll failures and the quantity lock
- [ ] 5.2 Green: implement them
- [ ] 5.3 Refactor with tests green

## 6. Cycle E: end to end (T16)

- [ ] 6.1 Red: the developer writes the Playwright and axe test in sample mode at 390 px and 1280 px, light and dark
- [ ] 6.2 Green and refactor: fix what it finds and save screenshots
- [ ] 6.3 Review the interface with `citi-distrilux-design` in light and dark color schemes

## 7. Consolidation

- [ ] 7.1 Run `pnpm format:check`, `pnpm verify` (typecheck, lint, tests, strict OpenSpec validation), `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`
- [ ] 7.2 `citi-verify-scope`, then `citi-close-change`: change document and ADR 0010 for response headers on `ApiError`
- [ ] 7.3 Archive the change after explicit confirmation
- [ ] 7.4 Commit, run gate 2 in a new session and prepare the pull request
