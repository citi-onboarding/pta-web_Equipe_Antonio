## 1. SDD

- [x] 1.1 Confirm the approved research plan, updated web base and backend PR contract.
- [x] 1.2 Define the orders delta and adapt the finance scope to the existing queue cards.

## 2. Red

- [x] 2.1 Obtain confirmation to start Red. Add unit coverage for basis-point formatting, example ceiling boundaries, queue schemas and approval problem mapping, and verify return problem messages through the detail route (T01, T04, T05, T13, T14).
- [x] 2.2 Add integration coverage for finance amounts, available controls, stale eligibility, invalid queue payloads and example approval (T02–T05, T14).
- [x] 2.3 Add detail integration coverage for capability flags, HTTP requests, history, role and ownership, send polling, return failure and credit provenance (T06–T09, T11–T13).
- [x] 2.4 Add or extend Playwright coverage for the sample flows with keyboard, widths, themes and axe (T10).
- [x] 2.5 Run the focused tests and record the intended failures before changing production code.

Red verification on Node 22.23.5:

- `pnpm typecheck` exited 0.
- `pnpm exec vitest run src/app/order-return-to-draft.test.tsx -t 'ignores duplicate activation' --reporter=dot` reported `Tests  1 failed | 34 skipped (35)`. The order loaded and the assertion could not find the accessible button named `Voltar ao rascunho`.
- `pnpm exec vitest run src/features/orders/__tests__/finance-schemas.test.ts src/features/orders/__tests__/finance-problems.test.ts src/features/orders/__tests__/example-finance.test.ts src/app/finance-queue.test.tsx src/app/finance-decisions.test.tsx src/app/order-return-to-draft.test.tsx -t 'S3-12' --maxWorkers 2 --reporter=dot` reported `Tests  53 failed | 8 passed | 149 skipped (210)`. Failures cover missing validations, queue figures, ceiling notices, the return action and credit notices. Existing behavior already satisfies the hidden-action cases and generic approval errors.
- `pnpm exec playwright test e2e/finance-queue.spec.ts --grep 'S3-12' --workers 2 --reporter=line` reported `8 failed`. At both widths and in both themes the new sample card or return control is absent, so the subsequent keyboard and axe assertions have not run.

## 3. Green

- [x] 3.1 Obtain confirmation to start Green. Implement the validated schemas, formatting and fixed problem messages.
- [x] 3.2 Extend the finance queue cards, confirmation panels and sample data and preserve rejection and refresh behavior.
- [x] 3.3 Implement the one-shot return action with detail refresh, history and notices, and add the credit provenance copy.
- [x] 3.4 Repeat the focused tests and record the passing results.

Green verification on Node 22.23.5:

- The S3-12 Vitest selection passed with `Test Files  8 passed (8)` and `Tests  90 passed | 149 skipped (239)` before the additional sample regression.
- The eight S3-12 Playwright scenarios passed, including keyboard, axe and horizontal overflow checks. The finance queue, order submission and order list Playwright run reported `39 passed (1.7m)`.
- The focused sample regression first reproduced the old total after replacing items on a returned seed. It passed after the replacement used the seed store. The final Vitest run of `orders-api.test.ts`, `finance-queue.test.tsx`, `orders-source.test.ts` and `example-finance.test.ts` reported `Tests  90 passed (90)`.
- Typecheck, targeted lint for the corrected files, format check, strict validation of the change and `git diff --check` exited 0.
- The four consumed OpenAPI operations and their relevant component schemas were unchanged from `1ee8879` to backend PR head `a5814b0`. The stored planning reference now uses the newer commit.

## 4. Refactor

- [x] 4.1 Obtain confirmation to start Refactor. Review structure and reuse within the orders feature while preserving behavior.
- [x] 4.2 Repeat the focused tests and record the passing results.

Refactor verification on Node 22.23.5, after merging `develop` at `417ec58`:

- `returnToDraftMessage` now reads the 409 types from a map and names the typed-503 check; the messages are unchanged. The merge also kept the sample available credit in one constant beside the sample credit limits.
- `pnpm exec vitest run src/features/orders src/app/finance-queue.test.tsx src/app/finance-decisions.test.tsx src/app/order-return-to-draft.test.tsx src/app/order-forwarding.test.tsx --maxWorkers 2 --reporter=dot` reported `Test Files  20 passed (20)` and `Tests  465 passed (465)`.
- `pnpm exec vitest run src/features/orders/__tests__/return-to-draft-problems.test.ts src/app/order-return-to-draft.test.tsx --reporter=dot` reported `Tests  52 passed (52)` after the final edit; `pnpm typecheck` exited 0.

## 5. Consolidation

- [x] 5.1 Review the interface with `citi-distrilux-design`, check light and dark at 390 and 1280 px, and capture sanitized example screenshots.
- [x] 5.2 Run focused Vitest, format check, verify, full tests with two workers, coverage, build, Playwright and strict OpenSpec validation.
- [x] 5.3 Write the change summary and record the contract and scope adjustments and test evidence.
- [x] 5.4 Commit with `[task:S3-12]`. Obtain Gate 2 from one independent reviewer, address findings and verify the final commit.
- [ ] 5.5 Prepare the draft PR to develop with the approved research plan, dependency and evidence. Request Antonio's review (V01–V02).

Consolidation verification on Node 22.23.5: the change document records the real output of format check, verify, coverage, build and the full Playwright run. Sanitized sample screenshots are in `docs/changes/screenshots/return-orders-to-draft/`.

Gate 2: one independent reviewer reviewed `7999d6d` (PASS with two P2 findings), both fixed in `2b10582` (stale return notice, test first) and `8fe36d1` (example return coverage); the same reviewer confirmed `8fe36d1` with `VERDICT: PASS`. After the fixes the focused selection reported `Tests  532 passed (532)`.

### PR review correction: zero credit limit

- Red: `vitest run src/features/orders/__tests__/approval-ceiling.test.ts` failed the zero-limit, zero-excess assertion (`1 failed | 11 passed`).
- Green: the corrected example rule passed the same file (`12 passed`) and the related example suite (`28 passed` across both files). `tsc --noEmit`, strict OpenSpec validation (`14 passed, 0 failed`), targeted Prettier and `git diff --check` passed. These local commands used Node.js 26 because Node.js 22 and pnpm were unavailable in the review checkout.
