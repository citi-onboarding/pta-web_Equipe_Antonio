## Context

`confirm-contract-proposal` (not archived) fixes the request failure messages.

## Decisions

- The in-progress refusal is told apart by problem type, the budget by the
  existing `isAiSpendLimit`, the limit by status 429, with the upload text.
- The warning informs and blocks nothing: the manager still decides.
- A second sample keeps the behaviour of the existing sample unchanged.
