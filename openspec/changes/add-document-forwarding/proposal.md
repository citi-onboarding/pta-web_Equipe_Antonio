## Why

A PDF that triage classifies as `other` (a receipt, a bank notice) ends at the seller's screen. S3-18 (back, PR #61) lets the uploader confirm a forward to finance or the manager. The portal must show the AI summary and suggestion without acting on them (RN-19), let the uploader confirm, and give MANAGER and FINANCE a queue of what was addressed to their role.

## What Changes

- On the result of a classified `other` triage, the uploader reads the summary (up to 3 lines) and the suggested destination, chooses Financeiro or Gerente (the suggestion pre-selected, nothing sent until `Encaminhar`) and sees the confirmation, also after a reload.
- A new entry `Documentos encaminhados` (`/documentos-encaminhados`): MANAGER and FINANCE read what was sent to their role, SELLER and MANAGER read what they sent; paged, with the PDF download only while it exists.
- Zod boundaries for the four back routes, an example source following `VITE_TRIAGE_SOURCE`, and messages for every refusal without showing the server `detail`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `document-triage`: the result offers a human-confirmed forward and a queue lists forwarded documents.
- `portal-navigation`: a new menu entry and address for forwarded documents.

## Impact

Consumes the back S3-18 routes under `/api/v1/document-forwards` and the optional `forwarding` field of the triage result (back PR #61, `openapi.json` at `cd0da2e`; not yet in the back `develop`). No web route of FINANCE to the triage pages and no new environment variable. The server decides who may forward and who may read; hiding a control is not security (RN-08). Out of scope: any back or mobile change, e-mail or WhatsApp, changing or cancelling a forward, forwarding to a named person.
