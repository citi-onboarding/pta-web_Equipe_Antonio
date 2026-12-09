## Context

The list route mounts search results only from two trimmed characters. History state carries search text and list position for the active user. The search schema currently shares its summary shape with records, and the order editor consumes the search response. See `proposal.md` for the motivation.

## Goals / Non-Goals

**Goals:** Prescribe the frontend behavior against the provisional S3-14 API, keep search and recent list validation strict, and reuse the existing session, query and card patterns.

**Non-Goals:** Change the customer record contract, search history mechanics, order editor UI, session lifecycle, or server authorization.

## Decisions

- Extend the common summary with a list item schema requiring `hasOverdue: z.boolean()`. Use it for search and recent with their respective bounds. The record continues extending the common summary. Adding the field to that shared summary would incorrectly require it on records. Defaulting a missing flag could silently hide overdue receivables.
- Use a dedicated relative endpoint function with the injected API client, response schema and abort signal. Expose it through the existing lookup source. Sample mode selects fixed codes in the agreed order and derives the flag from sample receivables so tests and demonstrations can run independently of the backend.
- Reuse `retryCustomerRead` and key the recent query by `["customer-lookup", source.kind, "recent"]`. The existing sign-in and sign-out paths clear the client cache, as for search. Exercise the session boundary in integration tests. A role name alone would not distinguish users with the same role. Keep the existing route guard for ADMIN and the API as the authority for the portfolios of allowed roles.
- Render the recent-section query only when the trimmed field is empty. Use the existing loading and retry states, a dedicated empty message, and normal record links without search history state. The existing search branch and short-input hint retain their own timing. A conditional section with its own query keeps the pending and failure states independent.
- Reuse `CustomerResultsList` with an `h3` under the named `h2` section and the default `h2` in search. Keep the existing card grid. Use `StatusChip` with its `bad`/`bad-bg` tokens and a text label plus glyph for overdue beside the existing status. Use `font-display` for the section and card headings, the existing `line` and `surface-raised` card tokens and `ink-muted` for secondary text. Allow chips to wrap in the existing definition cell and check both themes at phone and desktop widths.

## Risks / Trade-offs

- A list may show a different overdue status from a just-refreshed record during the existing 60-second `staleTime`. The existing cache policy still applies.
- A generic MSW record handler can match `/recent`. Register the explicit recent handler first wherever both are present and use an empty response for existing unrelated API-mode tests.
- S3-13 may land before the web review. Rebase onto the current `develop`, preserving the complete current requirement blocks and the record refresh path.

## Migration Plan

Develop against the proposed contract with HTTP test responses and the example source. Compare the backend OpenAPI with the provisional contract before integration. Integrate the backend first because a missing list flag invalidates search responses in the new portal. If rollback is necessary, revert the portal change independently while leaving the additive API fields and endpoint in place.
