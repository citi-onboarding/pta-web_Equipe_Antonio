---
change_id: confirm-order-review
date: 2026-12-10
status: in-progress
owners: [Bruno Rodrigues]
tags: [orders, security]
related_adrs: []
openspec_change: openspec/changes/confirm-order-review/
---

# S3-39 Confirm the lines to review before sending an order

## Objective

A draft created from a PDF, or with metre items, could be sent without anyone checking it (finding S3-39-A2). Sending now takes an explicit confirmation from the seller (RN-10, F05).

## Change made

A draft with an item marked for review, or with an unmatched PDF line, shows a checkbox above the send controls. The submit request carries `reviewConfirmed: true` only when it is ticked. The server refusal `order-review-required` shows the checkbox even when the page saw nothing to review. The sample source applies the same rule. The same pull request adds tests proving that leaving the contract proposal page, or losing the session while confirming, decides nothing; they change no production code.

## Resulting behavior

- While the box is unticked, `Enviar ao ERP` and `Confirmar preços e enviar` are unavailable and the reason is announced.
- Changing a product or quantity clears the tick; a new price does not.
- A draft with nothing to review looks and sends as before.

## Impact

The submit body gains the optional `reviewConfirmed`. The back change of S3-39-A2 **must be merged before this one**: the current API has a strict body and would refuse the field. The server remains the authority.

## Validations executed

- `pnpm format:check`: passed.
- `pnpm verify` (typecheck, lint, 169 test files with 2820 tests, `openspec validate --all --strict`, skills check): passed.
- `pnpm test:e2e` for `order-submission`, `finance-queue`, `order-editor` and `document-triage`: 45 passed.
- Coverage, build and the full e2e suite: left to CI.

## Related artifacts

- [Proposal](../../openspec/changes/confirm-order-review/proposal.md)
- [Spec](../../openspec/changes/confirm-order-review/specs/orders/spec.md)
- [Design](../../openspec/changes/confirm-order-review/design.md)
- [Tasks](../../openspec/changes/confirm-order-review/tasks.md)
- ADR: Not applicable (local, reversible change).

## Usage

Open a draft with a metre item or an unmatched PDF line, tick `Revisei as linhas marcadas para revisão` and send.

## Implementation notes

- The confirmation is not stored: leaving and reopening the draft asks again.
- Retry and finance approval are not covered.
- Not changed here: warning when leaving the contract page with unsaved edits (it would need a spec change).
