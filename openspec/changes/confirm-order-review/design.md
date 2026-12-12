## Context

The editor already shows the `Para revisão` chip on items and the list of unmatched PDF lines. The send controls live in one panel that receives the order; the import lines are read by the page.

## Goals / Non-Goals

**Goals:** make sending with lines to review a deliberate act, and keep the server as the authority.

**Non-Goals:** per-line marks, persisting the review, covering retry or finance approval.

## Decisions

- One checkbox for the whole draft, not one per line: the server contract is one boolean.
- The page passes a boolean (`importNeedsReview`) to the panel, so the `orders` feature needs nothing from `document-triage`.
- The tick is local state bound to the products and quantities of the draft; a price reread keeps it, an item change drops it. Rejected: storing it in the query cache, which would survive leaving the page.
- A server refusal makes the checkbox appear even when the page saw nothing to review (for instance when the import lines failed to load).
- Native checkbox with `accent-azul`, text in Barlow; reason in `text-ink-muted`. No new shared component: it is the only checkbox of the portal.

## Risks / Trade-offs

- Merged before the back, drafts with something to review are refused (unknown field). Mitigation: merge the back change first.
- Import lines still loading can leave the box hidden for a moment; the server refusal covers it.
