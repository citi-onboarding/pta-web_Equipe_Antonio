## Context

The order route (`order-detail-page.tsx`) reads one order and renders either the draft editor or the read-only view; item replacements are guarded by a ref lock and a "locked until a later read" rule based on the query's `dataUpdateCount`. Submit and retry take up to about 50 and 65 seconds on the server. The price quote of a conflict exists only in the `Order-Price-Quote` response header, and the shared `ApiError` drops headers. See proposal.md for motivation and the spec delta for behavior.

## Goals / Non-Goals

**Goals:** show the real outcome of every send; make a second or automatic send impossible from the browser; keep the outcome across the switch between editor and view; work against a back-end that does not yet return the ERP number or ownership.

**Non-Goals:** forwarding to finance, leaving `CREDIT_BLOCKED` or `SEND_ERROR` back to a draft, persisting the quote or outcome across reloads, background sending, service workers.

## Decisions

- **Response headers on `ApiError`.** `ApiError` gains `headers: Headers` from an optional option, filled by the shared transport. Rejected: a feature-level raw `fetch` (bypasses auth and error handling) and asking the back-end to repeat the quote in the body (contract already closed). Cross-cutting, so it gets an ADR at close time.
- **Validate at the edge.** Zod schemas in `types/order-submission.ts` for the `200` and each problem body; `lib/submission-problems.ts` maps status, type and schema to a typed outcome. Anything unrecognized is the generic outcome.
- **One hook at route level** (`queries/use-order-submission.ts`) owns the mutations, the outcome and the lock, so they survive the editor/view switch. A synchronous ref lock plus `useIsMutating` on a per-order key covers double activation and reopening. `retry: false` and `networkMode: "always"`: the default pauses offline mutations and sends them later by itself. Order reads are cancelled before the request.
- **90 s timeout** on submit and retry only; the 10 s default stays elsewhere. The limit covers reading the body too (second review, ADR-0011).
- **ERP number.** Show the detail's number, else the number of the `200`, which is also kept in the query cache under its own key (`gcTime: Infinity`) so a reread without the field does not erase it. Rejected: reading the order list for the number.
- **Follow-up by `refetchInterval`** (5 s, also in the background) for a 125 s window, both exported constants. A separate "being sent" window after `409 order-being-sent` trusts the server over a `DRAFT` read. Rejected: timers that call submit or retry.
- **The tab remembers a send** (second review, 06/12/2026): each activation and each `409 order-being-sent` go to `sessionStorage` (order id, user id, start time, status and counts of history entries and refusals at the activation, whether `SENDING` or `order-being-sent` was seen) until an answer or a read settles the send or the 125 s run out, so the window survives leaving and reloading the order. Entries of another user are ignored; sign-out and a rejected session clear them. A read counts only when it answered since the window started. Before any answer, an order still with the status and history of the activation is held, which covers a retry from `SEND_ERROR`; after `order-being-sent`, only an unmoved `DRAFT` is, so a too-early retry still settles at once. The lock "until a read" after an uncertain answer lives in the query cache, shared by a reopened page. Rejected: the history entry state (lost when the order is opened from a link) and `localStorage` (shared by tabs and kept after the session).
- **Errors never travel.** No `ApiError`, body or cause reaches the reporter or console; unexpected answers report a fresh `Error` with the status only.
- **Ownership** comes from an optional `isOwner`, sent by the back-end from back PR #37 (S2-06.2); while absent, "SELLER with credit" applies and the server's 403 decides. A seller reported as not the owner gets the read-only detail, so the automatic save never earns a 403.
- **Only the back-end decides** (06/12/2026, replacing the build switch `VITE_ORDER_SUBMISSION` of the first review). The order detail carries `submissionEnabled` (back PR #46), `true` only while `ERP_ORDER_WRITES=on`: one source of truth and no portal redeploy. The schema reads it as optional and an absent field counts as `false`, so the portal works against a back-end without PR #46 with sending off. A saved replacement, whose answer lacks the field, keeps the value of the last read. While it is `false`, the route renders no send area and the editor keeps the not-sent notice. The customer record and Meus pedidos do not carry the field; they keep the notice for sellers with real orders. Rejected: reading the flag from a cached order detail on those screens (it would depend on which order was opened last) and a new back-end route.
- **Quantity lock with the automatic save of #36.** The send is locked while a row's field differs from the confirmed quantity (reported by its change handler and by an effect that runs after the row decides whether to follow a confirmation) or while the page still wants a quantity saved (`wantedQuantities`); a save in progress only makes the controls wait. Nothing is queued while a send runs, and a queued quantity that cannot be saved stays queued.
- **Waits from server times** (30 s before a retry after a send error, 125 s of following `SENDING`) count from the history entry and are capped from now, so a device clock running behind cannot stretch them.
- **Leaving with a pending quantity** uses the router's `useBlocker` and a notice in the page, never a browser dialog.
- **Sample source** answers in the contract's shape, including `ApiError` bodies and headers.
- **Interface.** `submit-panel.tsx`, `credit-block-notice.tsx` and `price-change-review.tsx` render only, reusing `Button`, `Card`, `StatusChip`, `OrderStatusChip`, `formatCents` and `orderStatusPresentation`; colors come from the DistriLux `ok`, `warn` and `bad` tokens with `ink`, `ink-muted`, `line` and `surface`, never color alone and never blue for status. One filled blue button per screen: `Confirmar preços e enviar` replaces `Enviar ao ERP`.
- **Keep the not-sent notice behind the switch.** The pull request first removed it; the review kept it while sending is off (first behind `VITE_ORDER_SUBMISSION`, now behind `submissionEnabled`). The two requirements that ask for it are `MODIFIED` with the switch in their scenarios, merged into the main specification by hand.

## Risks / Trade-offs

- [A reload during the server's pre-commit checks reads `DRAFT`] → the remembered activation keeps the page following and locked for up to 125 s; an answer lost with the reload that left the order a draft costs that wait, then `Atualizar status` releases it.
- [Without `isOwner`, a seller who can read a colleague's draft sees the button] → the server answers 403 and the page says so; back PR #37 adds the flag.
- [The ERP cannot be read, or `ERP_ORDER_WRITES` is turned off after the detail was read] → the send answers 503 and the page says nothing was sent and points to the usual channel.
- [The customer record and Meus pedidos keep the not-sent notice while the back-end sends] → they do not carry `submissionEnabled`; once sending is on, a follow-up adds the field to those responses or removes the notice there.
- [A poll blip during a send hides the order] → keep the last confirmed order on transient failures while a send is followed.

## Migration Plan

Publish at any time: without back PR #46, or with `ERP_ORDER_WRITES` off, the portal behaves as before for real orders. To turn sending on, deploy the back-end with PR #46, set `ERP_ORDER_WRITES=on` on Railway and restart the back-end; to turn it off, set `off` and restart. The portal needs no redeploy. Rollback is redeploying the previous portal build; no data changes.
