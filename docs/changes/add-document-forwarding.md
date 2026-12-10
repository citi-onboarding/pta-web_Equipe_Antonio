---
change_id: add-document-forwarding
date: 2026-12-09
status: in-progress
owners: [AlamGuilherme]
tags: [document-triage, forwarding, portal-navigation]
related_adrs: []
openspec_change: openspec/changes/add-document-forwarding/
---

# Forward an "other" document to finance or the manager

## Objective

A seller or manager who triages a document that is neither an order nor a contract needs to hand it to finance or the manager from the portal, and the receiver needs a place to read it.

## Change made

- `document-triage` feature: Zod schemas and endpoint functions for `POST /api/v1/document-forwards`, `GET /api/v1/document-forwards` (`box`, `page`), `GET /api/v1/document-forwards/{id}` and `GET /api/v1/document-forwards/{id}/file`; the triage result accepts the optional `forwarding` block (summary and suggested destination).
- Result page: summary and AI suggestion for an "other" document, and a forward panel (radio group plus button) for sellers and managers. One request per document; a 409 refetches the forward state.
- New page `Documentos encaminhados` (`/documentos-encaminhados`) in `src/app`: tabs `Recebidos` and `Enviados por mim` by role, paging, PDF download while the file exists.
- Menu entry for SELLER, MANAGER and FINANCE; ADMIN gets the no-access page.
- The example source (`VITE_TRIAGE_SOURCE=example`) keeps forwards in memory and shows a confirmed forward in the selected role's received list, so the flow works without the back end.

## Resulting behavior

- The summary shows at most three lines; a second forward attempt (409) says the document had already been forwarded; Encaminhar explains why it is disabled when no destination is chosen.
- Seller and manager forward an "other" document once; the panel then shows `Encaminhado para X em <data>`.
- Finance sees only received forwards; a seller only sent ones; a manager both.
- An expired PDF shows `PDF indisponível: apagado depois de 90 dias.` with no download; the summary is rendered as literal text.
- A response missing `fileAvailable` is a contract error with a retry.
- The server `detail` is never shown to the user.

## Impact

Depends on the back-end change S3-18 (back PR #61, not merged when this was written), so live use waits for it. The example source covers the flow meanwhile. The detail page is also edited by web #54 (S3-07), which is open: whoever merges last keeps both parts. No new dependency, no environment variable.

## Validations executed

- `pnpm format:check`: passed.
- `pnpm verify`: 145 files, 2,285 tests passed.
- `pnpm test:coverage`: 2,285 tests passed; all files 97.67% statements, 98.61% functions.
- `pnpm build`: built.
- `openspec validate add-document-forwarding --strict`: valid.
- `pnpm test:e2e`: 321 passed (first run had 4 failures in menu lists of `access-denied.spec.ts` and `application.spec.ts`, fixed and rerun).

## Related artifacts

- [Proposal](../../openspec/changes/add-document-forwarding/proposal.md), [design](../../openspec/changes/add-document-forwarding/design.md), [tasks](../../openspec/changes/add-document-forwarding/tasks.md), delta specs for `document-triage` and `portal-navigation`.
- Related ADRs: not applicable here. The cross-cutting decision (counting and forwarding on the server) is ADR 0032 in the back repository.

## Usage

Sign in as seller or manager, open a classified "other" document under `Triagem`, choose the destination and press `Encaminhar`. Finance and managers read it under `Documentos encaminhados`.

## Implementation notes

Not archived yet; archiving needs the user's explicit confirmation. Live validation against the real API is pending the back merge.
