## Why

A draft created from a PDF can be sent to the ERP while lines are still marked for review and while metre items were never checked (finding S3-39-A2). Nothing read by the AI may be sent without a person confirming it (RN-10), and metre cable goes to review (F05).

## What Changes

- A draft with something to review shows the checkbox `Revisei as linhas marcadas para revisão`; sending and confirming changed prices stay unavailable until it is ticked.
- The send request carries `reviewConfirmed: true` only when the seller ticked it.
- A server refusal of type `order-review-required` shows a Portuguese message and the checkbox, without resending.
- The sample source applies the same rule.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orders`: sending a draft with lines to review needs the seller's confirmation.

## Impact

- Business: the seller takes one explicit step before sending a draft with metre items or unmatched PDF lines.
- Security: human confirmation of AI-read content (RN-10). The server remains the authority; the checkbox only carries the seller's statement.
- API contract: `POST /api/v1/orders/{id}/submit` gains the optional `reviewConfirmed` and the 422 `order-review-required`. The back change must be merged first: the current API refuses the unknown field.
- In scope: the web send controls, the request body, the refusal message and the sample source.
- Out of scope: per-line review marks, storing the review, retry and finance approval, back and mobile.
