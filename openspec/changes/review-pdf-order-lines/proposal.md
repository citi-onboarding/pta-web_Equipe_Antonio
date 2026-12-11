## Why

The API now sends a PDF order to the ERP only with a stored review of its lines
(RN-10, IA-04). The portal lists only the doubtful lines and has no way to record
the review, so no PDF order could be sent.

## What Changes

- The draft editor lists every imported line, matched ones included, with the
  printed excerpt, the suggested product and one decision per line.
- `Concluir revisão` stores the review through
  `PUT /api/v1/orders/{id}/import-review`.
- Sending a PDF draft is unavailable until its current items are reviewed; the
  409 `import-review-required` answer is explained and nothing is resent.
- The S3-39 checkbox remains only for orders without PDF lines.
- **BREAKING**: the portal requires the API of the same change.

Out of scope: editing the PDF text, contracts, automatic approval.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orders`: imported line review and the conditions to send.

## Impact

Business: the seller decides every line of a PDF before it can leave the portal.
Security: the server enforces the rule; the screen only explains it. PDF text is
shown as inert text and is never logged or stored by the browser.
API: new request and new response fields.
