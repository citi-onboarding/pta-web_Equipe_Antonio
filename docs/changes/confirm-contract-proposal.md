---
change_id: confirm-contract-proposal
date: 2026-12-08
status: in-progress
owners: [Kaio Ruan da Silva Barros]
tags: [document-triage, contracts, ai, s3-07]
related_adrs: []
openspec_change: openspec/changes/confirm-contract-proposal/
---

# S3-07 The manager checks and confirms a proposed contract

## Objective

A contract read by the triage agent becomes a saved contract only after the
commercial manager checks every field against the PDF and confirms it (RN-10,
RN-19, US-021). The portal had no way to do this: the triage result was read
only.

## Change made

- `Propor cadastro` on the triage result asks the API (pta-back S3-04) to read
  the contract into a proposal. It appears only for a MANAGER, on a classified
  contract with an identified customer, and only when the triage and contract
  sources are both API or both example. The button sits in the result header,
  beside `Baixar PDF`, in the `action` slot of `TriageResult`.
- The new route `/triagem/:id/contrato?proposta={proposalId}` is guarded with
  the contracts permission (MANAGER only) and keeps `Triagem` as the current
  menu item. The proposal id travels in the address, so a reload reads the same
  proposal; the page never asks for a new one while loading.
- The page shows each field editable beside its PDF excerpt (`Trecho do PDF`),
  checks the form with the API's rules before sending, sends the confirmation
  once and opens `/contratos` after invalidating the contracts query. Discard
  asks first and returns to the result with a notice.
- The API names no field in its refusals, only a status and a `detail` text.
  `lib/contract-proposal-form.ts` maps the four known pairs (end before start,
  notice not shorter than the term, unknown customer, repeated number) to their
  field; any other text falls back to a general message (decision D1 of the
  task).
- Money goes through `parseReaisToCents`/`formatCentsForInput` and dates
  through civil-date helpers (`daysBetween`), so no time zone moves a day.
- Example mode (`VITE_TRIAGE_SOURCE=example`) has a sample contract
  `CF-2026-090` whose proposal follows the same rules offline; the example
  contract list does not gain the saved contract (decision D2).

## Resulting behavior

- A manager on an eligible contract activates `Propor cadastro`, sees
  `Lendo o contrato…` for up to 130 seconds and lands on `Conferir contrato
proposto`. Repeated clicks send one request, even after leaving and
  reopening the triage while the reading runs; failures are explained and the
  result stays.
- Each proposed value appears prefilled with its excerpt, or `Sem trecho no
PDF.`; an empty value stays empty; an end calculated from months is marked
  `Calculado a partir da vigência em meses` until changed.
- Local and server refusals appear beside their field, which receives focus;
  values are kept. A proposal decided by someone else is read again and shown
  as confirmed or discarded.
- `Confirmar e salvar` and `Descartar` are unavailable while a decision is in
  progress; a confirmation opens the refreshed contract list.
- `Descartar` moves focus to `Confirmar descarte` in a group named by the
  question, and `Cancelar` returns focus to `Descartar`.
- After a confirmation or a discard, going back to the proposal address shows
  the decision (`Esta proposta já foi confirmada.` or `Esta proposta foi
descartada.`), not the pending form.
- With no notice in the PDF and an empty field, the form checks the 30 days the
  server applies; the number fields open a numeric keyboard on a phone.
- Sellers, finance and administrators cannot open the proposal address; a
  visitor goes to sign-in. Nothing from the proposal is logged or stored.
- The triage note now reads `O resultado é uma sugestão da IA. A triagem, por
si só, não grava pedido, contrato ou cliente.`

## Impact

- Depends on pta-back S3-04 (PR back #54). Until it merges, the default source
  stays `example` and real use is not possible; this PR merges after it.
- Couples the field mapping to the API's `detail` texts. A changed text
  degrades to a general message, never to a hidden refusal.
- Shares the `action` slot and the `role` passed to the detail page with S3-06
  (web #48). This change merged second, so its delta rewrites "Nothing but
  reading is offered" and "The result shows what the agent concluded and how"
  with both actions: the seller's `Criar rascunho do pedido` and the manager's
  `Propor cadastro` share the result header with `Baixar PDF`.
- ADR evaluation: not applicable. The change consumes an existing API contract
  inside one feature, adds no dependency or provider, and is reversible (the
  mapping disappears once the API names the field). The decisions are recorded
  in the OpenSpec design and the task.

## Validations executed

Node 22.23.2, pnpm 12.5.1, on the branch after merging `develop` (`4a94742`):

- `pnpm format:check` → `All matched files use Prettier code style!`
- `pnpm verify` → `Test Files  136 passed (136)`, `Tests  2146 passed (2146)`;
  `openspec validate --all --strict` → `Totals: 10 passed, 0 failed`;
  skills check passed.
- `pnpm test:coverage` → `Tests  2146 passed (2146)`; all files 97.93%
  statements, 95.12% branches, 98.73% functions, 98.63% lines (first run lost
  one worker to a Vitest start-up failure; the rerun passed).
- `pnpm build` → `built in 1.30s`.
- `pnpm exec playwright test e2e/contract-proposal.spec.ts` → `4 passed`
  (390 and 1280 px, light and dark, keyboard, axe, no horizontal scroll).
- `pnpm test:e2e` → `287 passed (16.5m)`.

## Related artifacts

- Proposal: `openspec/changes/confirm-contract-proposal/proposal.md`
- Design: `openspec/changes/confirm-contract-proposal/design.md`
- Specs: `openspec/changes/confirm-contract-proposal/specs/document-triage/spec.md`,
  `openspec/changes/confirm-contract-proposal/specs/portal-navigation/spec.md`
- Tasks: `openspec/changes/confirm-contract-proposal/tasks.md`
- ADRs: not applicable (see Impact).

## Usage

- Real data: `VITE_TRIAGE_SOURCE=api` and `VITE_CONTRACTS_SOURCE=api`, with
  the API from pta-back S3-04. Sign in as a manager, open a classified
  contract in `Triagem`, choose `Propor cadastro`, check the fields and choose
  `Confirmar e salvar`.
- Demonstration: both sources `example`; the sample `Contrato CF-2026-090 -
exemplo.pdf` is in the triage list.

## Implementation notes

- The browser waits 130 seconds for the proposal, longer than the 120 seconds
  the API allows the model, so the manager receives the API's own answer. If
  the browser still gives up, the message says the reading may still be
  running; asking again returns the pending proposal without a new reading.
- A confirmation whose answer is lost may still have saved the contract, so
  the message asks to check the contract list before trying again.
- The sample proposal keeps its decision per page load (module-level source).
- Date inputs show the browser's locale format; the value sent is always
  `YYYY-MM-DD`.
