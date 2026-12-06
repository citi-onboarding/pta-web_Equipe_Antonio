## 1. SDD

- [x] 1.1 Check the submit, retry and detail contract in the back-end `openapi.json`
- [x] 1.2 Developer reviews proposal, spec delta, design and tasks
- [x] 1.3 Load `citi-distrilux-design web` before writing interface code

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
- [x] 4.2 Green: submission hook and lock, send panel, credit block notice, price review, route composition
- [x] 4.3 Refactor with tests green

## 5. Cycle D: follow-up and unsaved quantities (T04, T11, T13)

- [x] 5.1 Red: the developer writes tests for polling, the being-sent follow-up, poll failures and the quantity lock
- [x] 5.2 Green: implement them
- [x] 5.3 Refactor with tests green

## 6. Cycle E: end to end (T16)

- [x] 6.1 Red: the developer writes the Playwright and axe test in sample mode at 390 px and 1280 px, light and dark
- [x] 6.2 Green and refactor: fix what it finds and save screenshots
- [x] 6.3 Review the interface with `citi-distrilux-design` in light and dark color schemes

## 7. Consolidation

- [x] 7.1 Run `pnpm format:check`, `pnpm verify` (typecheck, lint, tests, strict OpenSpec validation), `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`
- [x] 7.2 `citi-verify-scope`, then `citi-close-change`: change document and ADR 0010 for response headers on `ApiError`
- [x] 7.3 Archive the change after explicit confirmation
- [x] 7.4 Commit, run gate 2 in a new session and prepare the pull request

## 8. Review corrections (06/12/2026)

- [x] 8.1 Merge `develop` with the automatic quantity save of #36 and its follow-up #38, and move the quantity lock to it
- [x] 8.2 `VITE_ORDER_SUBMISSION` switch, `off` by default, keeping the not-sent notice; new text for a 503 without type
- [x] 8.3 30 s wait before a retry after a send error, 125 s counted from the start of `SENDING`, both capped from now
- [x] 8.4 Refused products marked in their lines; the credit of a block opened later explained
- [x] 8.5 No editor for a seller reported as not the owner
- [x] 8.6 Leaving with a pending quantity waits for the save; a quantity decided directly leaves the queue
- [x] 8.7 Only the back-end decides: `submissionEnabled` of the order detail (back PR #46) replaces `VITE_ORDER_SUBMISSION`; absent counts as off

## 9. Second review corrections (06/12/2026)

- [x] 9.1 Remember each activation and each answer that the order is already being sent in the tab, so the follow-up and its lock survive leaving and reloading the order; ignored for another user, cleared when the session ends
- [x] 9.2 The 90-second limit of the JSON client covers reading the body (ADR-0011)
- [x] 9.3 Independent check: a retry from `SEND_ERROR` stays followed after a reload, the lock of an uncertain answer is shared by a reopened page, the follow-up never outlasts 125 s from now, and a `401` whose body stalls still ends the session
- [x] 9.4 The tab keeps only the order id, the user id and the start time; what the page saw stays in its memory, and another sign-in clears the tab memory
- [x] 9.5 `requestBlob` bounds the body of a refused file and of the file by the timer, and runs the unauthorized hook outside it even when a `401` body stalls
