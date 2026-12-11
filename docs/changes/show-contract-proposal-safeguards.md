---
change_id: show-contract-proposal-safeguards
date: 2026-12-11
status: in-progress
owners: [Kaio Barros]
tags: [contracts, document-triage, ai, rn-10]
related_adrs: []
openspec_change: openspec/changes/show-contract-proposal-safeguards/
---

# IA-04 Safeguards on the contract proposal screens

## Objective

The manager sees that a contract PDF carried instructions, and knows why a read
was refused (RN-10).

## Change made

The proposal schema requires `maliciousInstruction`; the proposal page shows a
note before the fields when it is true. The request for a proposal explains a read
already in progress, the hourly limit and the AI spend limit. The sample source
has a second contract that carries the note.

## Resulting behavior

- No field is filled or changed because of an instruction in the PDF.
- A refused request keeps the "Propor cadastro" button for a new attempt.

## Impact

Requires the API of the same change (`guard-contract-proposals`), published first:
an older API does not send `maliciousInstruction` and the answer is rejected.

## Validations executed

See the pull request: format, `pnpm verify`, coverage, build, `pnpm test:e2e` and
`openspec validate show-contract-proposal-safeguards --strict`.

## Related artifacts

`openspec/changes/show-contract-proposal-safeguards/`. The decision record is
ADR-0043 in the back-end repository
(`0043-reserve-the-contract-proposal-and-confirm-the-notice.md`).

## Usage

Request a proposal from a contract triage as manager.

## Implementation notes

The in-progress refusal is recognised by its problem type, not by its text.
