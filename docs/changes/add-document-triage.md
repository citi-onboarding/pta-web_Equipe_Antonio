---
change_id: add-document-triage
date: 2026-12-04
status: in-progress
owners: [Bruno]
tags: [document-triage, portal, security, accessibility]
related_adrs: [ADR-0008, ADR-0009]
openspec_change: openspec/changes/archive/2026-12-05-add-document-triage/
---

# S2-26 Document triage in the portal

## Objective

Let a seller or the sales manager send a PDF for AI triage, read the provisional result and the agent's steps, and recover the original, without anything being saved to business records (PRD US-018, US-023; RN-10, RN-19).

## Change made

- New feature `src/features/document-triage/`: Zod schemas of the S2-13 contract, the four calls, an API and a sample source, query and mutation hooks, the upload form, result, and list components.
- `/triagem` replaces its title-only page; new route `/triagem/:id`; `src/app/document-triage-source.ts` reads the new public setting `VITE_TRIAGE_SOURCE` (`example` | `api`, default `example`).
- Shared API client: multipart bodies and `requestBlob` (ADR-0008). The JSON path is unchanged and its earlier tests pass without edits.
- `formatCnpj` moved from the customer feature to `src/shared/lib/`.
- Zod runs without run-time code generation in the whole portal (ADR-0009). This was not in the original scope; it was chosen on 2026-12-03 when the browser test found the policy violation, and Antonio approved it on 2026-12-04.
- The shared test setup now guards `window`, so a test can run in the node environment.

## Resulting behavior

- A file that is not a PDF, is empty, or is above 10,000,000 bytes (the API limit) is refused before any request. While the analysis runs (up to 90 seconds) the page shows `Analisando o documento…` and refuses a second send.
- A finished upload opens its result: type, reason, customer or customer options, observations, and the agent steps, all as inert text. Unread and failed documents have their own headings.
- Upload refusals (400, 403, 413, 415, 429, 503) have their own messages; a 503 reads as the AI usage limit only when its problem detail is the spend limit, and otherwise says triage is unavailable; anything else says the upload could not be confirmed and refreshes the list. Uploads are never retried.
- The list shows earlier triages with a result link and a PDF download, with pages that keep keyboard focus while loading.
- Both pages carry the fixed notice that the result is an AI suggestion and offer no agent action.
- An upload or download that ends after the session ended writes nothing, navigates nowhere, and saves nothing.
- Only unexpected failures are reported, with the operation, error kind, and status. A 503 other than the AI spend limit is unexpected.

## Impact

- **Routes:** `/triagem` has content; `/triagem/:id` is new for SELLER and MANAGER.
- **API contract:** consumes back `develop` at `cd8cb9a` unchanged. Ownership and role are enforced by the API.
- **Environment and release:** real data needs `VITE_TRIAGE_SOURCE=api` in Vercel Production and a redeploy; nothing was set or deployed here. The image declares the build argument with default `example`.
- **Content security policy:** `vercel.json` is unchanged. The `blob:` download works under it; the browser test adds only the preview API origin to `connect-src`.
- **Whole portal:** every API call goes through the changed client, and every Zod validation is now interpreted.
- **Compatibility:** `playwright.config.ts` pins `VITE_API_URL` and `VITE_TRIAGE_SOURCE` for browser tests. S2-03 (#26) reached `develop` during this change and was merged in, keeping both sides of every conflict; its order screens now run on the changed client and on interpreted Zod validation.

## Validations executed

Node 22.23.5, pnpm 12.5.1, on 2026-12-04, after merging `develop` at `7f69e6f` (S2-03).

| Command                                                                                          | Result                                                                    |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                                                                 | passed                                                                    |
| `pnpm format:check`                                                                              | passed                                                                    |
| `VITEST_MAX_WORKERS=2 pnpm verify` (typecheck, lint, tests, spec validation, skills)             | passed; 81 files, 967 tests; OpenSpec 12 passed, 0 failed                 |
| `VITEST_MAX_WORKERS=2 pnpm test:coverage`                                                        | passed; statements 97.69%, branches 94.6%, functions 98.12%, lines 98.37% |
| `pnpm build`                                                                                     | passed, with Vite's warning for a chunk above 500 kB (534.86 kB)          |
| `pnpm test:e2e`                                                                                  | 158 passed                                                                |
| `playwright test document-triage -g "triages and downloads" --repeat-each=15` (before the merge) | 60 passed                                                                 |
| `openspec validate add-document-triage --strict`                                                 | valid                                                                     |

Screens were checked in light and dark at 390 px and 1280 px: [screenshots](screenshots/add-document-triage/).

The browser test was intermittent during development for two reasons in the test itself: it focused the download button of the result page before that page had left, and it registered the file-chooser listener immediately before the key. Both are fixed.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-add-document-triage/proposal.md), [design](../../openspec/changes/archive/2026-12-05-add-document-triage/design.md), [tasks](../../openspec/changes/archive/2026-12-05-add-document-triage/tasks.md)
- [Specifications](../../openspec/changes/archive/2026-12-05-add-document-triage/specs/)
- [ADR-0008](../adr/0008-file-transfer-through-the-shared-api-client.md), [ADR-0009](../adr/0009-zod-without-run-time-code-generation.md)

## Usage

Leave `VITE_TRIAGE_SOURCE` unset for sample data. Set it to `api`, point `VITE_API_URL` at the API, and rebuild to use real triages.

## Implementation notes

- The list carries no uploader name, so the manager's list does not say who sent each file.
- The AI spend limit is told apart from the other `503`s (unavailable model key, run governance, a proxy) by the problem `detail` the API sends, `Limite de uso da IA atingido` (review of 2026-12-04; it replaces the 2026-12-03 decision of one message for every 503).
- A status `failed`, absent from the task card, has its own message.
- The real API source was exercised only against simulated HTTP, not against a running API.
- Sample company names were not compared with the DistriLux spreadsheets.
