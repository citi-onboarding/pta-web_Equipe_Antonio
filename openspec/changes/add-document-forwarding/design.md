## Context

The back S3-18 routes: `GET /api/v1/document-forwards/{documentId}` (`{ canForward, forward }`, SELLER and MANAGER, 404 when the reader is not the uploader), `POST /api/v1/document-forwards` (`201` new, `200` same destination again, 409 `document-not-forwardable` or `document-already-forwarded`), `GET /api/v1/document-forwards?box=received|sent&page=n` and `GET /api/v1/document-forwards/{documentId}/file` (404, 410). The result of an `other` triage gains the optional `forwarding: { summary, suggestedDestination } | null`. Features cannot import each other; composition stays in `src/app`.

## Goals / Non-Goals

**Goals:** show summary and suggestion, confirm once, list forwards by role, show unavailability honestly.
**Non-Goals:** any server rule in the browser, a new env variable, a FINANCE triage menu, editing a forward.

## Decisions

- **W-A State from the server.** For a classified `other` triage read by a SELLER or MANAGER the page asks the forward state. The panel with the radio group and `Encaminhar` appears only when `canForward` is true; when `forward` is set a read-only line shows it (also after a reload); a 404 shows no panel and no message. Rejected: inferring the uploader from the list or the role.
- **W-B After confirming.** The panel becomes `Encaminhado para Financeiro em 09/12/2026 às 14h32` (Recife time, the portal's full date format). On `409 document-already-forwarded` it shows the fixed refusal and re-reads the state.
- **W-C Queue.** `/documentos-encaminhados` for SELLER, MANAGER and FINANCE. MANAGER and FINANCE see `Recebidos`; SELLER sees only `Enviados por mim`; MANAGER sees both. No request for `received` is made by a SELLER. Menu order: after `Triagem` for SELLER and MANAGER, after `Fila do financeiro` for FINANCE.
- **W-D Unavailable.** A null summary shows `Resumo indisponível.`; `fileAvailable: false` offers no download and shows `PDF indisponível: apagado depois de 90 dias.`; a 410 on download shows the same text; a 404 shows `Documento não encontrado.`.
- **Source.** The forwards methods join `DocumentTriageSource`, so `VITE_TRIAGE_SOURCE` switches them too. Rejected: a new env variable.
- **Text only.** Summary, file name and every server text render as React text with `white-space: pre-line`, never as HTML.
- **One request.** The forward mutation is keyed per document, `retry: false`, `networkMode: "always"`, and a second activation in flight is ignored.
- **Visual system.** Reuse `Button`, `StatusChip`, `DataTable`, `ResultSection`, the sample notice and existing tokens (`text-ink`, `text-ink-muted`, `text-bad`, `border-line`); at most one filled blue button per screen; no literal colors.

## Risks / Trade-offs

- [The pre-selected suggestion reads as a decision] → the note `Sugestão da IA` and an explicit button; no request until pressed.
- [Back not merged] → the example source runs the whole flow; live validation waits for back PR #61.
- [S3-07 (web #54) edits the same detail page] → keep the change to the action slot; whoever merges second resolves the page keeping both parts.

## Migration Plan

Deploy after back S3-18. A back without the routes answers 404 on the state read, which shows no panel; rollback is the previous web version.
