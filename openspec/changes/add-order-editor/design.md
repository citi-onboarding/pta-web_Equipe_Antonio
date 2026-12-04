## Context

See `proposal.md`. Web `develop` already has the S1-19 customer record, S1-I02 tokens and TanStack Query source pattern; back `develop` already has the S2-02 OpenAPI. The order API accepts full item-list replacement and computes all prices, totals, review flags and current credit server-side.

## Goals / Non-Goals

**Goals:** Make server-confirmed state the only saved state in the editor, preserve the existing seller guard, and align customer and order data sources for the seller's creation path.

**Non-Goals:** Browser persistence, optimistic pricing, submission or credit approval, and a merge policy for two open tabs.

## Decisions

1. **Source coordination.** `VITE_ORDERS_SOURCE` defaults to `api` per Kaio (2026-12-02). In the seller customer flow, either API setting selects API customers; sample customers appear only when both settings are `example`. This lives in app composition, so the customer and orders features do not import each other. Rejected: independent defaults that offer fictitious customer codes to the real order API; changing the unrelated manager/finance customer default.
2. **Draft state.** The API source receives the injected protected `ApiClient`, validates order/product responses with Zod, and uses TanStack Query keys containing source kind and ID/search. Creation and full-list replacement are mutations without automatic retry. A replacement updates the cached order only on success. Rejected: optimistic item state that claims a failed write was saved.
3. **Sample state.** The example source uses invented products and customer codes and keeps draft state only in the TanStack Query cache. The notice says it is a demonstration; closing the tab loses sample edits. Rejected: localStorage/IndexedDB, because the task forbids browser draft storage; a fake HTTP endpoint, because it would blur sample and real behavior.
4. **Product and line interaction.** Search starts at two trimmed characters. Selection plus a whole-number quantity builds a replacement list from the latest confirmed draft; a duplicate increases its quantity. Editing and removing lines use the same replacement endpoint. Buttons are disabled while a write is pending, so a rapid second click does not send a second request. A refused write keeps the last confirmed draft visible when access allows it. Rejected: sending the displayed price or recomputing a saved total in the browser.
5. **Routing and privacy.** `/pedidos/:id` is a SELLER-only child of the existing session boundary. The server enforces owner and portfolio on every API call. On 403/404 or invalid reads, no prior order data is rendered. Rejected: treating the client guard as authorization.
6. **Visual mapping.** Use DistriLux `surface`, `surface-raised`, `ink`, `ink-muted`, `line-forte`, `azul`, `warn`/`warn-bg`, and `bad`/`bad-bg`; shared `Button`, `Card`, `PageHeading` and `StatusChip` where they fit. Money and quantities use tabular numerals. Status has text and a glyph; no literal palette values. Review at 390 px and desktop in light and dark schemes with axe.
7. **Replacement recovery.** Hide the entire draft when a replacement denies access or says the draft is missing. Read it again before displaying details. After a network error, server failure, or invalid success response, keep the last confirmed view while reading, but block edits until the order is confirmed. Rejected: replaying a full replacement or letting the next edit use a list that may be stale.

## Risks / Trade-offs

- Two POSTs can create two drafts according to S2-02. Disable creation while pending and make no automatic retry; an ambiguous network failure still requires the seller to check before retrying.
- Full-list PUT has no version field. A second tab can overwrite the first tab's later edit; refetch on return and show only server-confirmed state, without promising conflict resolution.
- Current credit and table price can change between reads and submission. Display the latest order response; S2-05/S2-06 own final checks.
- Example drafts disappear after tab close by design. Only API mode satisfies cross-tab restoration.
- A protected 401 follows the existing session cleanup; 403/404 show no cached private order.

## Migration Plan

Add the web setting and feature without server migration. Build and deploy with `VITE_ORDERS_SOURCE=api` only when the S2-02 routes are available; both are already on back `develop` locally. Roll back the web build to remove the editor; drafts saved on the server remain untouched. No OpenSpec archive is part of this task without Kaio's separate authorization.
