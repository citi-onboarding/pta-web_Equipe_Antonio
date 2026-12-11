---
change_id: review-pdf-order-lines
date: 2026-12-11
status: in-progress
owners: [Kaio Barros]
tags: [orders, document-triage, ai, rn-10]
related_adrs: []
openspec_change: openspec/changes/review-pdf-order-lines/
---

# IA-04 Review of every PDF line before sending

## Objective

The seller records what was checked on each line read from a PDF before the order
can leave the portal (RN-10).

## Change made

The draft editor lists every imported line with one decision field, stores the
review through `PUT /api/v1/orders/{id}/import-review` and locks sending until the
review of the current items exists. The sample source applies the same rules.

## Resulting behavior

- Matched lines are listed too and start as included.
- Sending a PDF draft is unavailable, with its reason, until it is reviewed, and
  again after the items change.
- A refusal of the review or of the send is explained; nothing is resent.
- The S3-39 checkbox remains only for orders without PDF lines.

## Impact

Requires the API of the same change: the response has new fields, so publish both
together. The server stays the authority; the screen only explains the rule.

## Validations executed

See the pull request: format, `pnpm verify`, coverage, build, `pnpm test:e2e` and
`openspec validate review-pdf-order-lines --strict`.

## Related artifacts

`openspec/changes/review-pdf-order-lines/`. The decision record is ADR-0042 in the
back-end repository.

## Usage

Open a draft created from a PDF, decide every line and select "Concluir revisão".

## Implementation notes

The review state is never computed in the browser: after items are saved the
imported lines are read again.
