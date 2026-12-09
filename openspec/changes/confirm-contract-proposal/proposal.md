## Why

The sales manager must check the contract the AI read before it enters the contract list and drives notice alerts (US-020, RN-10, RN-19). The API (S3-04, pta-back PR #54) already proposes contract fields with a source excerpt per field and saves a contract only on an explicit confirmation; the portal still offers no way to request, check, correct, confirm or discard that proposal (DocuData S3-07).

## What Changes

- The triage result of a classified contract with an identified customer offers `Propor cadastro` to the MANAGER only, when the triage and contract sources are both API or both example.
- A new manager-only page, `/triagem/{id}/contrato`, shows the proposal as an editable form: number, customer code, start, end (marked when calculated from a term in months), notice days, automatic renewal, payment term, minimum monthly amount and amendment, each beside its PDF excerpt shown as plain text.
- `Confirmar e salvar` sends the final fields once; while it is in flight, confirm and discard are unavailable. Known server refusals (end before start, notice not shorter than the term, unknown customer, repeated number) appear beside their field; other failures appear as a general message. On success the portal opens `/contratos` with the list requested again.
- `Descartar` asks for an in-page confirmation, because a discarded proposal cannot be requested again for the same PDF, then returns to the triage result with a notice.
- An empty extracted field stays empty: the form never fills it. Money is typed in reais and sent in integer cents; dates are civil dates (`YYYY-MM-DD`) shown as `dd/mm/aaaa`.
- Sample mode (`VITE_TRIAGE_SOURCE=example`) has a sample contract triage and proposal, with the same checks, without any request.
- The triage note changes from "nothing was saved" to "the triage by itself saves nothing", since the result page now leads to a confirmation that can save a contract.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `document-triage`: the result page may offer `Propor cadastro`; new requirements for the proposal page, its confirmation, discard, errors, API contract and sample mode.
- `portal-navigation`: new manager-only address `/triagem/{id}/contrato`.

## Impact

- **Business:** the manager confirms or discards every AI-read contract; nothing is saved without her click (RN-10). Contracts confirmed here feed the S2-16 list.
- **Security:** only MANAGER sees the action and opens the page, and the server checks again (403). PDF excerpts are untrusted data, rendered as text. A double click on confirm makes one request; the API also refuses a second decision (409).
- **API contract:** consumes, without changes, the four S3-04 routes (`POST /api/v1/document-triage/{id}/contract-proposal`, `GET /api/v1/contract-proposals/{id}`, `POST /api/v1/contract-proposals/{id}/confirm`, `POST /api/v1/contract-proposals/{id}/discard`), validated with Zod. The field mapping relies on the current `detail` texts of S3-04; an unknown text falls back to a general message. Real use waits for PR #54 to merge.
- **Code:** `src/features/document-triage` (API functions, types, form component, sample data, queries), `src/shared/lib/currency.ts` (reais-to-cents parsing), `src/app` (route, detail page action, new page). No change to `src/features/contracts` or to the back.
- **Out of scope:** extraction (S3-04), editing saved contracts, renewal alerts (S3-09, S3-10), the contract list and its situations (S2-16, web #46).
- **Coordination:** S3-06 (web #48) modifies the same `Nothing but reading is offered` requirement and the same triage files; this change merged last, so its delta carries both result actions.
