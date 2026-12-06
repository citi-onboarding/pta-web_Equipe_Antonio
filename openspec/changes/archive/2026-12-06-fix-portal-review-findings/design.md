## Context

See proposal.md (Why). Sign-out and sign-in navigate with `replace`, so the entry the user signed out from is replaced, but earlier entries of user A stay in the tab's history with A's search in their state.

## Goals / Non-Goals

**Goals:** no search, position or customer of one user ever shown for another; correct privacy wording; announce every add; no flashing buttons during saves.

**Non-Goals:** clearing other history entries (the browser offers no way); queuing add or remove clicks made during a save.

## Decisions

- **User marker.** `customerSearchState` and `typedCustomerSearchState` write `userId` (from the confirmed session, passed to the pages as `PortalUser.id`); `customerSearchFromState`, `customerListReturnFromState` and `wasTypedInField` return nothing unless the entry's `userId` equals the current one. An entry from another user is treated as an empty one, so the field clears and nothing is requested or restored. The token is never used: it is a credential and changes on each sign-in. Sign-out already replaces the current entry with `/entrar`, so that entry keeps no search.
- **Repeated announcement.** The page keeps `{ text, count }` for confirmed adds and appends a no-break space on even counts, so the live region's content changes even when the message repeats. Rejected: remounting the region with a new key (a region inserted with its text is not reliably announced); clearing then setting on a timer (timing-dependent).
- **Busy buttons.** `Button` gains `busy`: clicks and keys are ignored, `aria-busy="true"` is set, the variant colors stay and the hover change is dropped, with a progress cursor. The editor passes `busy={saving}` and `disabled={locked}`; `locked` (checking the draft or not a draft) keeps the unavailable style. The page's `save` still drops any replacement while one is pending, so a click during a save never sends a duplicate or out-of-order request.

## Risks / Trade-offs

- [A click during a save is ignored, not queued] → Saves are short; the button shows a progress cursor and `Salvando pedido…` is announced.
- [The user id stays in the tab's history] → An opaque id, already in the session the tab holds; it only lets the portal reject foreign entries.

## Migration Plan

Front-end only; ships with PR #36. Rollback is reverting the commits.
