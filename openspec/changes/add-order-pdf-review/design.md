## Context

See proposal.md. The web already has triage sources, an order source, an editor and a seller-only submit control. The S3-03 branch publishes POST `/api/v1/document-triage/{id}/order-draft` and GET `/api/v1/orders/{id}/import-lines`, both returning `{ orderId, lines }`; the latter has no file name. Web features cannot import each other.

## Goals / Non-Goals

**Goals:** Compose the two features in app routes, validate the S3-03 wire shape, present review context without changing draft arithmetic or submission.

**Non-Goals:** PDF extraction, catalog matching, F25 comparison, server permissions, new editor, persisted PDF filename, new environment switches.

## Decisions

- **Feature isolation:** `document-triage` owns the POST and its mutation; `orders` owns the GET and its read query. App routes join them with navigation state. Rejected: a feature importing the other feature.
- **Filename lifetime:** pass the triage filename through navigation state for the immediate editor transition. GET import-lines does not include it, so a reload keeps the imported lines but cannot reconstruct the banner. Rejected: storing customer PDF names in browser storage or inventing a new backend field.
- **Price source:** map imported line prices by product code only for items in the confirmed order; render the confirmed order price and totals untouched. Duplicate imported lines can produce more than one printed price for one item; show alerts for distinct differing printed prices without changing the item. Rejected: copying printed prices into order items.
- **Sample pairing:** only use an example draft when both triage and order sources are examples. A mixed configuration must not create an example order from a real triage. Rejected: implicit fallback from an API failure to examples.
- **Read failure:** the order remains editable while the import-line read has a visible error and retry, because the source read does not mutate the order. Rejected: silently treating an error as an empty import.
- **Visual system:** reuse `Button`, `Card`, `StatusChip`, `PageHeading`, `formatCents` and existing `bg-surface`, `border-line`, `text-ink`, `text-ink-muted`, `text-warn` and `bg-warn-bg` tokens. The warning has text and a status label. No literal color or new token.

## Risks / Trade-offs

- [S3-03 not in web develop] → validate against its checked branch OpenAPI and rerun integration after merge.
- [Creation answer lost after server wrote the draft] → do not retry automatically; a manual repeat uses the backend's one-draft-per-document rule.
- [File name unavailable on reload] → keep line review from GET and show the banner only in the immediate flow.
- [Untrusted printed text] → render as React text; never interpret as HTML.
- [Cross-feature UI] → composition stays in `src/app`, with feature-local API and components.

## Migration Plan

Deploy after S3-03. Existing orders return an empty imported-line list; rollback is the previous web version. No data migration or new setting is required.
