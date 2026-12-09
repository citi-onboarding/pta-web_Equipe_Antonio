---
change_id: add-order-pdf-review
date: 2026-12-08
status: in-progress
owners: [Kaio Ruan da Silva Barros]
tags: [document-triage, orders, accessibility, security]
related_adrs: []
openspec_change: openspec/changes/add-order-pdf-review/
---

# S3-06 Review PDF-created order drafts in the portal

## Objective

Let a seller create a draft from an eligible triaged order PDF and review imported lines and printed prices in the existing order editor before choosing whether to submit it.

## Change made

- Added an authenticated, Zod-validated draft creation call (`timeoutMs = 120_000`) in document triage and an imported-lines read in orders (gated to the editable seller draft editor and isolated under `["orders", source.kind, "import-lines", id]`), sharing `orderImportSchema` in `src/shared/lib/order-import.ts` with matching example implementations (including 403 for `FINANCE`/`ADMIN`).
- Composed the seller action beside `Baixar PDF` inside `TriageResult`'s header card (preserving the portal shell from #45), with per-document mutation tracking via `useIsMutating` and clean state isolation across `:id` navigation.
- Composed the order review in the existing editor: imported-line panel lists lines needing review or not found; item alerts show printed prices that differ from confirmed ERP prices.
- Kept draft arithmetic, item mutations and submission on the existing order path. The PDF text is rendered as React text.

## Resulting behavior

- A seller viewing a classified order with an identified customer can create one draft; the action shows progress and leaves the triage visible on failure. A manager, an ineligible result, or mismatched example/API sources do not offer the action.
- The immediate editor shows the PDF name. A direct revisit loads review lines and printed-price warnings from the API, without reconstructing a filename absent from its contract.
- A failed imported-line read shows an error and retry while the confirmed order remains editable. A manual order has no import panel or printed-price warning.
- Imported lines whose printed text expired (null after the PDF's 90-day retention) show `Texto do PDF não está mais disponível.` and keep their price warnings.
- Definite creation refusals (404; 409 `order-import-in-progress`, `customer-not-eligible`, `order-not-draft`, `document-not-order`, `document-customer-required`, `document-customer-fixed`; 422 `order-lines-not-found`, `product-not-available`; 503 `order-extraction-failed`) get their own message; only uncertain failures (network, timeout, 500, contract mismatch) ask the seller to check the orders.
- A pending creation keeps the action busy across leaving to `/triagem` and returning to `/triagem/:id` without starting a second POST, and navigating to a different triage document clears any previous alert.
- Each price warning compares the PDF price with the confirmed order's ERP unit price. The existing order subtotal and total remain authoritative, and creation never submits the order.

## Impact

- **Routes and flow:** `/triagem/:id` gains a seller action; `/pedidos/:id` gains imported-line context in the existing editor.
- **API and release:** consumes S3-03 POST `/api/v1/document-triage/{id}/order-draft` and GET `/api/v1/orders/{id}/import-lines` (already merged on the backend `develop` branch via PR #53). The backend owns document and order authorization, catalog prices and idempotency. Live integration must be checked before promoting to `main`.
- **Environment and compatibility:** no new setting or migration. The example flow requires both `VITE_TRIAGE_SOURCE=example` and `VITE_ORDERS_SOURCE=example`; the API flow requires both set to `api`.
- **Risk:** draft creation is a write. The UI does not retry it automatically after an uncertain result. The GET contract lacks the source filename, so the banner is available on the immediate transition only.

## Validations executed

Review integration and fixes after merging `develop` (`1e38647`):

| Command                                                                                                              | Result                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Focused Vitest (`document-triage`, `orders`, triage routes, `order-flow`, `literal-colors`, `distrilux-token-usage`) | 29 files, 541 tests passed.                                                                                   |
| `pnpm format:check`                                                                                                  | Passed; all matched files use Prettier code style.                                                            |
| `pnpm verify` (`tsc --noEmit`, `eslint .`, `vitest run`, `openspec validate --all --strict`, `check-agent-skills`)   | Passed: 0 type/lint errors; 137 files, 2,139 tests passed; 13/13 OpenSpec items valid; 17 mirrored skills OK. |
| `pnpm exec vitest run --coverage --maxWorkers 2`                                                                     | 137 files, 2,139 tests passed; 97.69% statements, 95.07% branches, 98.69% functions, 98.44% lines.            |
| `pnpm build`                                                                                                         | Passed: `tsc --noEmit` and `vite build` (454 modules transformed).                                            |
| `pnpm exec playwright test e2e/document-triage.spec.ts e2e/order-editor.spec.ts e2e/distrilux-identity.spec.ts`      | 128 Chromium tests passed (390/1280 px × light/dark, WCAG 2.1 AA via axe, zero horizontal overflow).          |

## Related artifacts

- [Proposal](../../openspec/changes/add-order-pdf-review/proposal.md), [design](../../openspec/changes/add-order-pdf-review/design.md), [tasks](../../openspec/changes/add-order-pdf-review/tasks.md), [triage delta](../../openspec/changes/add-order-pdf-review/specs/document-triage/spec.md), and [orders delta](../../openspec/changes/add-order-pdf-review/specs/orders/spec.md).
- Playwright E2E checks (`e2e/document-triage.spec.ts`, `e2e/order-editor.spec.ts`, `e2e/distrilux-identity.spec.ts`) verify accessibility (WCAG 2.1 AA) and horizontal overflow at 390 px and 1280 px in both light and dark themes.
- ADR: Not applicable. The change follows the existing source, feature boundary, Zod and order editor patterns and consumes the S3-03 contract without changing a durable boundary, adding a dependency, or setting a new security or compatibility invariant.

## Usage

For the sample, set both source variables to `example`, open the classified order result, and create the draft. For live data, set both to `api` and rebuild against a running S3-03 backend.

## Implementation notes

The imported lines are fetched only when the seller opens an editable draft; the PDF name is carried only through navigation state. A reload or direct order URL can show imported lines but not the source banner. API contract tests use simulated responses with MSW.
