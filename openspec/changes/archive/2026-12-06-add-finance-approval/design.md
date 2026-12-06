## Context

Back S2-07 is merged and provides `forward`, `finance-queue`, `approve` and `reject`. The web already has the order detail, the send flow (S2-05/S2-06) and a sample source behind `VITE_ORDERS_SOURCE`. The planning prompt `prompts/S2-25.md` of the workspace holds decisions D1 to D10, binding for this change.

## Goals / Non-Goals

**Goals:** forward from the order page; queue with approve and reject for FINANCE and MANAGER; rejection reason for the seller; sample source with the same contract.

**Non-Goals:** order list and full history (S2-09), stale-order alert (F17), links from queue rows, pagination, polling, approval ceiling, approver names, retries by finance.

## Decisions

- Follow the real contract (`200` bodies, typed `409`, `422`, `503`); no `202`.
- Forward does not depend on `submissionEnabled`; approve with sending off answers an untyped `503` and the order stays queued.
- One decision at a time on the queue page (a single mutation key, an in-flight ref, `useIsMutating`), because approve can take about 65 s and the ERP has a rate limit.
- Mutations never retry (`networkMode: "always"`, `retry: false`); after an uncertain answer the decision buttons stay locked until a read of the queue succeeds, the pattern of `use-order-submission.ts`.
- Errors are classified into a fixed message set (`lib/finance-problems.ts`); `reportError` gets only a status. The only server texts shown are the ERP refusal detail and user-authored justification and reason, as plain text.
- Waiting time is computed on the page from `forwardedAt`; no polling.
- Sample answers are built over `createExampleStore` and parsed with the API schemas; no new seeds.
- Approve success reuses `orderSentSchema`; invalidation covers the queue key, the order and the `list` prefix only.
- ADR: not expected; the decision belongs to the back and this change only shows it (recorded in the change summary).

## Risks / Trade-offs

- A stale queue lets a second approver act: the server answers 409 and the page rereads.
- The back contract may differ from the copy read on 2026-12-06: reread `openapi.json` before writing schemas and report any difference.
- Layout of long unbroken text cannot be measured in jsdom: checked by eye at 390 px and by wrapping classes in tests.
