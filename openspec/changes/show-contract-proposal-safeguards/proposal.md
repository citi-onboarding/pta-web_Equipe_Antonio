## Why

The API now flags instructions found in a contract and can refuse a proposal as
in progress, rate limited or out of AI budget. The portal must say so (IA-04).

## What Changes

- The proposal page warns when the document had instructions.
- The request failure message distinguishes in progress, hourly limit and budget.
- A second sample contract shows the warning offline.

## Capabilities

### New Capabilities

### Modified Capabilities

- `document-triage`: request failure messages and the instruction warning.

## Impact

- Requires the API of the sibling change; publish together, API first.
- Archive `confirm-contract-proposal` before this change.
- Out of scope: excerpt verification.
