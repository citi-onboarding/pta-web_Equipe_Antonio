## 1. Contract and pure units

- [ ] 1.1 Reread the back `openapi.json` for the four routes and report any difference from the design
- [ ] 1.2 Schemas and limits in `types/finance.ts`; export the timestamp schema (T07, T08)
- [ ] 1.3 `lib/waiting-time.ts` (T18), `lib/order-rejection.ts` (T16), `lib/finance-problems.ts` (T05, T13, T14, T21)

## 2. Sources

- [ ] 2.1 `api/forward-order.ts`, `get-finance-queue.ts`, `approve-order.ts`, `reject-order.ts`; export the 90 s timeout from `send-order.ts`
- [ ] 2.2 `OrderSource` methods and `api/example-finance.ts` (T17)

## 3. Navigation

- [ ] 3.1 `financeQueue.roles` to FINANCE and MANAGER; update `navigation.test.ts`, `router.test.tsx`, e2e menus (T15)

## 4. Forward

- [ ] 4.1 `queries/use-forward-order.ts` and `forward-to-finance-panel.tsx`; wire into the order page (T01 to T06, T22, T16)

## 5. Queue and decisions

- [ ] 5.1 `queries/finance-queries.ts`, `finance-queue-table.tsx`, page states (T07, T08)
- [ ] 5.2 `queries/use-finance-decisions.ts`, `finance-decision-panel.tsx`, notices (T09 to T14, T21)
- [ ] 5.3 Cache and sample cross-flow (T19)

## 6. Verification

- [ ] 6.1 Update existing tests that asserted the old behavior (`order-submission.test.tsx`, `orders-source.test.ts`, e2e)
- [ ] 6.2 e2e with axe, light and dark, 390 and 1280 px (T20); check by eye
- [ ] 6.3 `format:check`, `verify`, `test:coverage`, `build`, `test:e2e`
- [ ] 6.4 Change summary in `docs/changes/add-finance-approval.md` with the ADR evaluation
