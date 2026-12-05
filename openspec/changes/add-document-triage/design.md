## Context

See `proposal.md` for motivation and `specs/` for the required behavior.

- **Base:** `origin/develop` at `560f386`.
- **Contract:** back `openapi.json` on `develop` at `cd8cb9a`: `DocumentTriageResult` (`id` uuid, `fileName`, `createdAt`, `status` `classified | unreadable | failed`, nullable `documentType` `order | contract | other`, nullable `reason` and `customer`, `customerOptions`, `observations`, `steps` `{ kind, summary }`) and `DocumentTriageList` (`items` with the summary fields, `page`, `totalPages`). Errors are `application/problem+json`.
- **Transport:** `createApiClient` always JSON-encodes the body, defaults to a 10 s timeout, and clears the timer when the headers arrive.
- **Patterns:** `sales-dashboard` (build-time source, Zod at the endpoint, `Card`), `customer-lookup` (retry rule, detail route), ADR-0006 (a protected `401` ends the session and clears the cache).
- **Open PR:** #26 (S2-03) edits the same app and environment files; edits here stay additive.

## Goals / Non-Goals

**Goals:** every scenario maps to an automated test; switching to real data is configuration only; the JSON path of the client is untouched.

**Non-Goals:** filtering by role or ownership in the browser (the API does it, RN-08); keeping any copy of the PDF.

## Decisions

1. **D1 — File transfer in the shared client.** A `FormData` body is passed to `fetch` unchanged without `Content-Type`; a new `requestBlob` shares URL check, auth, credentials, `onUnauthorized`, and `ApiError`, and keeps its timer armed until the body is read. `request` keeps its signature and behavior. Rejected: `fetch` inside the feature (second HTTP path) and a signed or token-in-URL link (needs an API change). Cross-cutting: ADR-0008.
2. **D2 — Timeouts per request:** 90 s for upload (the analysis may take a minute), 60 s for download, the default elsewhere.
3. **D3 — Source chosen by `VITE_TRIAGE_SOURCE`** (`example | api`, default `example`), read in `src/app`. The sample source is stateless, uses invented data and fixed UUIDs, never keeps the chosen file, and delays the upload so the waiting state is visible.
4. **D4 — Orchestration in two hooks.** `useUploadDocument` wraps a mutation with `retry: false`, `networkMode: "always"`, `gcTime: 0`; busy is the global mutation count for its key plus a ref guard; the detail cache is seeded and navigation requested only from the per-call callback, which does not fire after unmount. `useDownloadDocument` compares the session token before saving and returns nothing, so the Blob never sits in mutation data.
5. **D5 — Reporting through one function** that sends a synthetic error and `{ operation, kind, status }` for unexpected failures only. Reads report from an effect; no global query-cache handler. Rejected: passing the original error (`ApiError.body` and `ApiContractError.issues` can hold document data).
6. **D6 — Only the AI spend limit `503` shows the AI usage limit message,** recognized by the problem `detail` the API sends (`Limite de uso da IA atingido`); any other `503` (no model key, run governance off, a proxy) says triage is unavailable and is reported. Status `failed` has its own message (planning session, 2026-12-03; the split was decided in the review on 2026-12-04).
7. **D7 — Dates parsed in the schema** with `parseAbsolute` into a timestamp, so a bad date is a contract error and never throws during render.
8. **D8 — No CSP change expected.** A `blob:` anchor download is not governed by `connect-src` or `default-src`; the browser test applies the `vercel.json` header, adding only the preview API origin to `connect-src`. Any other violation stops the work.
9. **D9 — Generator output replaced.** `pnpm gen:feature document-triage` runs only after a Red phase, and every generated sample file and test is replaced or deleted, so no placeholder remains and no feature code precedes its test.
10. **D10 — Visuals:** DistriLux tokens only (`surface-raised`, `line`, `line-forte`, `ink`, `ink-muted`, `azul`, `bad`, `bad-bg`), `Card`, `PageHeading`, `Button` (one primary: `Enviar`; the rest secondary). Statuses are text; `StatusChip` is used for `Não lido` (`warn`) and `Falhou` (`bad`).
11. **D11 — Zod without code generation (decided 2026-12-03).** Zod 4 probes `new Function("")` while object schemas are built; the published policy blocks it and the browser records a `script-src eval` violation on every page, already at `/entrar`. A side-effect module in `src/shared` sets `z.config({ jitless: true })` and is the first import of `src/main.tsx`, so it runs before any schema exists. Cross-cutting: validation in the whole portal skips Zod's compiled fast path. Rejected: allowing `'unsafe-eval'` in `vercel.json` (weakens the policy for everything) and letting the browser test ignore the report (production keeps recording it and a real `eval` could hide behind it). Recorded in ADR-0009.

## Risks / Trade-offs

- [Client change affects every call] → Old client tests pass unedited; full suite.
- [Personal data in logs] → D5 and a marker test.
- [Duplicate upload costs AI budget] → no retry, busy guard, honest message after a timeout.
- [jsdom and Node use different `FormData` and `Blob`] → the wire format is proven in a node-environment test; the shared setup guards `window`.
- [The spend limit is recognized by its `detail` text] → if the API changes that text, the portal shows "unavailable" and reports it, which is visible and safe (D6).
- [Preview sends no Vercel headers] → the browser test injects them.

## Migration Plan

1. Merge with `VITE_TRIAGE_SOURCE` unset (sample mode).
2. To go live, set `VITE_TRIAGE_SOURCE=api` in Vercel Production and redeploy. Rollback: set `example` and redeploy.
