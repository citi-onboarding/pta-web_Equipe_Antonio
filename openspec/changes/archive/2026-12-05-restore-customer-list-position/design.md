## Context

See proposal.md (Why). The app has no scroll restoration: React Router's `<ScrollRestoration>` keeps positions in session storage, which the customer-lookup spec forbids for customer data, and the page scrolls the window, not an inner container.

## Goals / Non-Goals

**Goals:** bring the list back to where the person was, with the opened customer focused; name the remove button by its action.

**Non-Goals:** scroll restoration on other pages; changing where a record page opens.

## Decisions

- **Position in the history state.** A plain click on a result link is intercepted: the list first replaces its own history entry with the term, `window.scrollY` and the customer code (marked as written by the page, so the field keeps its text), then opens the record with the same state. The browser back button finds the position in the list entry; `← Clientes` carries it in its own state. Clicks with a modifier key or another button keep the link's default behavior. Rejected: `<ScrollRestoration>` (session storage); writing `window.history.state` directly (bypasses the router and the memory router used in tests).
- **Restore after the results render.** `CustomerSearch` runs a layout effect once the current term's results are in the page: it focuses the opened customer's link with `preventScroll`, calls `window.scrollTo` with the saved position, and calls `scrollIntoView({ block: "center" })` on the link when no position is known or the link is outside the viewport. The pending position is cleared after one restore and whenever the person types.
- **Validation of the state.** The position must be a finite number of zero or more and the code a text of 1 to 100 characters; anything else is ignored.
- **Remove button.** Visible `Remover item`, `aria-label` `Remover item: <descrição>` (visible label first, WCAG 2.5.3).

## Risks / Trade-offs

- [Two navigations per opened record] → The replace finishes before the record opens (`navigate` returns a promise in the data router); the list entry only changes state, so nothing is fetched.
- [A different result list on return, after the cache expires] → The focus and the fallback scroll still lead to the opened customer when it is in the results.

## Migration Plan

Front-end only; ships with PR #36. Rollback is reverting the commits.
