## Context

The order route (`order-detail-page.tsx`) reads one order and renders either the draft editor or the read-only view; item replacements are guarded by a ref lock and a "locked until a later read" rule based on the query's `dataUpdateCount`. Submit and retry take up to about 50 and 65 seconds on the server. The price quote of a conflict exists only in the `Order-Price-Quote` response header, and the shared `ApiError` drops headers. See proposal.md for motivation and the spec delta for behavior.

## Goals / Non-Goals

**Goals:** show the real outcome of every send; make a second or automatic send impossible from the browser; keep the outcome across the switch between editor and view; work against a back-end that does not yet return the ERP number or ownership.

**Non-Goals:** forwarding to finance, leaving `CREDIT_BLOCKED` or `SEND_ERROR` back to a draft, persisting the quote or outcome across reloads, background sending, service workers.

## Decisions

- **Response headers on `ApiError`.** `ApiError` gains `headers: Headers` from an optional option, filled by the shared transport. Rejected: a feature-level raw `fetch` (bypasses auth and error handling) and asking the back-end to repeat the quote in the body (contract already closed). Cross-cutting, so it gets an ADR at close time.
- **Validate at the edge.** Zod schemas in `types/order-submission.ts` for the `200` and each problem body; `lib/submission-problems.ts` maps status, type and schema to a typed outcome. Anything unrecognized is the generic outcome.
- **One hook at route level** (`queries/use-order-submission.ts`) owns the mutations, the outcome and the lock, so they survive the editor/view switch. A synchronous ref lock plus `useIsMutating` on a per-order key covers double activation and reopening. `retry: false` and `networkMode: "always"`: the default pauses offline mutations and sends them later by itself. Order reads are cancelled before the request.
- **90 s timeout** on submit and retry only; the 10 s default stays elsewhere.
- **ERP number.** Show the detail's number, else the number of the `200`, which is also kept in the query cache under its own key (`gcTime: Infinity`) so a reread without the field does not erase it. Rejected: reading the order list for the number.
- **Follow-up by `refetchInterval`** (5 s, also in the background) for a 125 s window, both exported constants. A separate "being sent" window after `409 order-being-sent` trusts the server over a `DRAFT` read. Rejected: timers that call submit or retry.
- **Errors never travel.** No `ApiError`, body or cause reaches the reporter or console; unexpected answers report a fresh `Error` with the status only.
- **Ownership** comes from an optional `isOwner`; while absent, "SELLER with credit" applies and the server's 403 decides.
- **Sample source** answers in the contract's shape, including `ApiError` bodies and headers.
- **Interface.** `submit-panel.tsx`, `credit-block-notice.tsx` and `price-change-review.tsx` render only, reusing `Button`, `Card`, `StatusChip`, `OrderStatusChip`, `formatCents` and `orderStatusPresentation`; colors come from the DistriLux `ok`, `warn` and `bad` tokens with `ink`, `ink-muted`, `line` and `surface`, never color alone and never blue for status. One filled blue button per screen: `Confirmar preços e enviar` replaces `Enviar ao ERP`.
- **Remove the not-sent notice** with its module and the `notice` prop that exists only for it. The two requirements that asked for it are `MODIFIED` and lose their `Drafts are not sent yet` scenarios. OpenSpec refuses to apply a modification that drops a scenario, so these two blocks were merged into the main specification by hand.

## Risks / Trade-offs

- [A reload during the server's pre-commit checks reads `DRAFT` and leaves the button free] → the server lock answers `order-being-sent` and the page follows it.
- [Without `isOwner`, a seller who can read a colleague's draft sees the button] → the server answers 403 and the page says so.
- [Published while `ERP_ORDER_WRITES` is off, every send answers 503 and the old notice is gone] → release condition in the pull request; the page never claims the order was sent.
- [A poll blip during a send hides the order] → keep the last confirmed order on transient failures while a send is followed.

## Migration Plan

Publish only after the back-end with submit and retry is deployed with `ERP_ORDER_WRITES` on. Rollback is redeploying the previous portal build; no data or configuration changes.
