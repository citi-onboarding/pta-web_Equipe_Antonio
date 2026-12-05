## Why

Patrícia and Fernanda receive orders and contracts as PDF files and open them one by one to find out what each is and which customer it belongs to (S2-26, PRD US-018 and US-023). The API side (S2-13) is on the back `develop`, but `/triagem` in the portal is still only a title.

## What Changes

- `/triagem` (SELLER and MANAGER) stops being a placeholder: it sends one PDF for triage, shows `Analisando o documento…` while waiting, and lists earlier triages with a link to each result and a PDF download.
- New address `/triagem/:id` (SELLER and MANAGER): document type, reason, customer or customer options, observations, and the agent steps, all as plain text.
- A fixed notice on both pages says the result is an AI suggestion and nothing was saved to an order, contract, or customer. No agent action is offered (RN-10, RN-19).
- A public build setting `VITE_TRIAGE_SOURCE` (`example` or `api`, default `example`) chooses between invented sample data and the real API. An API failure never turns into sample data.
- The shared API client learns to send a multipart body and to receive a file, without changing the JSON path.
- The CNPJ formatter moves from the customer feature to shared code.
- Zod stops generating code at run time, in the whole portal, so the published content security policy records no violation.

### In Scope

The two pages, the upload checks (type and size), the result states (`classified`, `unreadable`, `failed`), upload, detail, list, and download errors including the AI usage limit, the sample and API sources, unit, integration, and Playwright + axe tests, light and dark screenshots at 390 and 1280 px, the change summary, and an ADR for file transfer through the shared client.

### Out of Scope

Turning a triage into an order draft (F19), proposing a contract (F20), forwarding other documents (F24), the AI run audit screen (F23/F31), choosing among customer options, deleting or re-running a triage, showing the PDF inside the portal or in a new tab, drag and drop, multiple files, upload progress or cancel, showing who uploaded a document, any back-end or contract change, CSP or global query default changes, and setting Vercel variables or deploying.

## Capabilities

### New Capabilities

- `document-triage`: Sending a PDF for AI triage, reading the provisional result and its steps, listing earlier triages, downloading the original, and the sample/real data source.

### Modified Capabilities

- `portal-navigation`: `/triagem/:id` joins the protected portal with the same permission as `/triagem`, and `/triagem` is no longer a title-only destination.

## Impact

- **Business:** a seller or the manager learns what a PDF is and whose it is without opening it, and checks the agent's steps before acting by hand.
- **Security:** documents may hold names, phones, and emails of people. All four routes use the Bearer session token; the API enforces role and ownership (RN-08) and answers `404` outside the reader's scope. Responses are validated with Zod and kept only in the in-memory query cache; the PDF is never cached or stored. No file name, document content, or result text reaches the console or the error reporter. All server text is rendered as inert text (prompt injection, RN-10). `VITE_TRIAGE_SOURCE` is public and carries no secret.
- **API contract:** consumes the S2-13 contract on back `develop` at `cd8cb9a` (`POST` and `GET /api/v1/document-triage`, `GET /api/v1/document-triage/{id}`, `GET /api/v1/document-triage/{id}/file`), unchanged.
- **Code:** new feature `src/features/document-triage/`; `src/shared/lib/api/create-client.ts` (new `requestBlob`, `FormData` bodies); `src/shared/lib/format-cnpj.ts`; new detail route and source selection in `src/app`; environment schema, `.env.example`, `Dockerfile`, `README.md`, `playwright.config.ts`; the test setup guard for node-environment tests. No new dependency or secret.
- **Release:** real data needs `VITE_TRIAGE_SOURCE=api` in Vercel Production and a redeploy.
