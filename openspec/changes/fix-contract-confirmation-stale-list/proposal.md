## Why

Review of the S3-39 commit found that confirming a contract proposal leaves the cached contract lists stale when the manager has already left the page. The server creates the contract, but the hook returns before invalidating the `contracts` queries, so the list can omit the new contract until its data goes stale on its own. The behaviour is already specified by `confirm-contract-proposal` (the contract appears in the list after a confirmation); the portal does not deliver it in this case.

## What Changes

- After a confirmed answer, the decision hook marks the `contracts` queries stale before it checks whether the page is still open. Navigation to the contract list still happens only while the page is open.

Scope excludes:

- the discard path, which creates no contract;
- the contract form, its messages and the other hooks;
- the back-end and the mobile app;
- archiving any change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No requirement changes: the pending `confirm-contract-proposal` deltas already describe the expected behaviour. The change sets `skip_specs: true`.

## Impact

- **Business:** the contract list shows a contract the manager just confirmed, even if the manager moved on while the request was running.
- **Security:** no change. The guards against navigating or writing to the cache after leaving or signing out stay; invalidating after sign-out touches an already cleared cache.
- **API contract:** no change. Requests, payloads and routes are the same.
- **Code:** `src/features/document-triage/queries/use-contract-proposal-decision.ts` and one test in `src/app/routes/contract-proposal-decision.test.tsx`.
