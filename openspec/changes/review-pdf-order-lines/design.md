## Context

The server stores the review and compares its digest with the current items. The
screen only shows `review.current` from the imported-lines read.

## Decisions

- The review state is never computed in the browser: after items are saved the
  imported lines are read again.
- `Include` offers only products already in the order; adding a product stays in
  the existing search.
- A matched line whose product is in the order starts as included. Nothing is
  stored until the seller activates `Concluir revisão`.
- The request carries the items on screen, so the server can refuse a review of
  items that changed meanwhile.

## Risks / Trade-offs

- A preselected line may be accepted without reading → every line stays visible
  with its excerpt next to the choice.
