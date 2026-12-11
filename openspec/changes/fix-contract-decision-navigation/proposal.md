## Why

The manual test of S3-39 (task S3-39-A3) found that, after the manager decides a contract proposal, the page neither leaves nor says why. The server answers correctly each time. The behaviour is already specified by `confirm-contract-proposal`; the portal does not deliver it.

- Confirming (`201`) stays on the proposal page with "Esta proposta já foi confirmada." instead of opening the contract list.
- Confirming a proposal already decided elsewhere (`409`) says nothing.
- Discarding (`204`) stays on the proposal page instead of returning to the triage result.

## What Changes

- The decision hook marks itself alive again on every effect setup, so React's development remount (`StrictMode`) no longer silences navigation and error answers.
- After a confirmed answer, the portal opens the contract list without waiting for the contract data to be read again. The invalidation still happens. With the contract notices on, that wait re-rendered the page and cancelled the navigation, in development and in the production build.

Scope excludes:

- the contract form, its messages and the other hooks;
- the order review work (S3-39-A2);
- the back-end and the mobile app;
- archiving any change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No requirement changes: the pending `confirm-contract-proposal` deltas already describe the expected behaviour. The change sets `skip_specs: true`.

## Impact

- **Business:** the manager sees the result of the decision instead of a page that looks stuck or silent.
- **Security:** no change. The guards against navigating or writing to the cache after leaving or signing out stay.
- **API contract:** no change. Requests, payloads and routes are the same.
- **Code:** `src/features/document-triage/queries/use-contract-proposal-decision.ts`, a new test file in `src/app/routes/`, and an opt-in strict mode flag in the test harness.
