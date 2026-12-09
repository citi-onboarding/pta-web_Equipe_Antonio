## Context

See proposal.md (Why). The API side is S3-04 (pta-back PR #54, head `164af88`, not merged): `contract-proposals.schemas.ts`, `contract-proposals.router.ts`, `contract-proposals.openapi.ts` and `src/app/create-contract-proposal.ts`. Its refusals are plain `application/problem+json` without a field pointer; the field is known only from `status` and `detail`. Creating a proposal calls the model (up to about a minute); a pending proposal is returned again without another call; a decided one makes the create route answer `409`. There is no route that finds a proposal by triage.

On the web, the triage result (`src/app/routes/document-triage-detail-page.tsx`, `src/features/document-triage/components/triage-result.tsx`) is read-only today, and S3-06 (web #48, open) adds an `action` slot to `TriageResult` and passes the role from the router to the detail page.

## Goals / Non-Goals

**Goals:** a manager-only proposal page that cannot save without an explicit click, maps known server refusals to fields, survives a reload, and works in sample mode without requests.

**Non-Goals:** any change to the back, to `src/features/contracts`, or to how the contract list is computed; a shared form-field component for the whole portal.

## Decisions

1. **Proposal id in the query string.** The page address is `/triagem/{id}/contrato?proposta={proposalId}`. The create route is the only way to obtain the id and costs a model call when no proposal exists, so the page never calls it on load: the id comes from the address, and the page reads `GET /contract-proposals/{proposalId}` and checks that `triageDocumentId` equals `{id}`. _Rejected:_ calling create on page load (a reload or a typed address could start a paid model call without a click); keeping the id only in navigation state (lost on reload).

2. **Proposal operations live in the triage source.** `DocumentTriageSource` gains `proposeContract`, `getContractProposal`, `confirmContractProposal` and `discardContractProposal`, each backed by one `api/*.ts` function (API) or by the sample store (example), so `VITE_TRIAGE_SOURCE` keeps choosing both. _Rejected:_ a separate `VITE_*` setting (one more public switch for the same documents).

3. **Field errors by status and detail (decision D1 of Kaio, 2026-12-08).** A small mapper in `lib/` turns the four known S3-04 refusals into field messages, as `isAiSpendLimit` already does for the spend limit; anything else becomes a general message. The form runs the same checks before sending, so a typical mistake never reaches the server. _Rejected:_ adding a `field` extension to the back (reopens PR #54).

4. **Mutations do not retry and do not run offline later.** Create, confirm and discard use `retry: false` and `networkMode: "always"`, like the upload. A ref set before `mutate` and cleared in `onSettled` blocks a second call in the same tick; the buttons use `disabled` while pending. Navigation happens in the per-call `onSuccess`, which TanStack Query skips when the page unmounted, so a session that ended does not navigate.

5. **Cache.** The proposal query key is `["document-triage", kind, "contract-proposal", proposalId]`. After a confirmation the page invalidates the `["contracts"]` queries before opening `/contratos`; after a `409` it invalidates the proposal query so the decided state appears. The form keeps its values in component state seeded once from the proposal; it is not copied to a store.

6. **Mixed sources hide the action (D2).** The detail page, composed in `src/app`, compares the triage source kind with the contracts source kind (`useContractsSource`). The sample list does not gain the confirmed contract.

7. **Money and dates.** `src/shared/lib/currency.ts` gains `parseReaisToCents` (accepts `35000`, `35.000,00`, `R$ 1.234,5`; refuses dot decimals such as `35.00`, more than two decimals, negatives and values above `2147483647` cents) and `formatCentsForInput` (`30.000,00`). Dates use native `type="date"` inputs whose value is the civil `YYYY-MM-DD`; the term length uses whole-day arithmetic on civil dates (`civil-date.ts` gains `daysBetween`), never `Date` parsing in the local zone.

8. **Reuse S3-06's shapes (D4).** `TriageResult` gains the same optional `action?: ReactNode` prop, and the router passes `user.role` to `DocumentTriageDetailPage` the same way, so the conflict with #48 stays small. The triage note uses the same new text as S3-06.

9. **Visual identity.** Inputs use the existing field classes (`border-line-forte bg-surface text-ink rounded-md border`), labels `font-display text-ink-muted text-sm font-semibold`, errors `text-bad`, excerpts `text-ink-muted` inside a `blockquote`, the calculated mark as text plus an icon with `text-ink` on `bg-surface-alt` (not a status color). `Confirmar e salvar` is the only filled `Button`; `Descartar`, `Confirmar descarte` and `Cancelar` are `secondary`. Sections use `ResultSection`.

## Risks / Trade-offs

- [The back changes a `detail` text] → the mapper falls back to the general message, so nothing is lost; the mapper test pins the four texts to the S3-04 head `164af88`.
- [Conflict with S3-06 (#48)] → same slot and router shape; this change merged second, so its delta states `Nothing but reading is offered` and `The result shows what the agent concluded and how` with both the seller and the manager actions.
- [A timeout after the server saved] → the message tells the manager to check the contract list; a new confirm answers `409` decided and shows the decided state.
- [The browser waits longer than the model limit: 130 s against the 120 s the back allows the model (`AI_REQUEST_TIMEOUT_MS`, `maxRetries: 0`)] → the manager normally receives the API's own answer (the proposal or a 503). If the browser still gives up, the message says the reading may still be running; a new `Propor cadastro` returns the stored pending proposal without another model call (S3-04).
- [A manager empties an extracted notice and the server re-applies it] → the form refuses an emptied extracted notice (`Informe o aviso prévio.`); omission is sent only when the proposal had none.
- [Sample decisions leak between tests] → the sample decision state lives in each sample source instance; tests create their own source, and the app keeps one instance per page load.
- [Native date inputs vary by browser] → their value is always `YYYY-MM-DD`; E2E covers Chromium at 390 and 1280 px.

## Migration Plan

Not applicable: no data or setting changes. Real use waits for pta-back PR #54; until then `VITE_TRIAGE_SOURCE=example` shows the sample flow.
