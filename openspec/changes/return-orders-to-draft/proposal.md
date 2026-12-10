## Why

Sellers need a way to adjust credit-blocked and rejected orders, and to recover failed deliveries when the ERP confirms the order is absent. Finance needs the customer's limit, order total and excess share alongside the approval controls to apply the 20% ceiling.

## What Changes

- Offer eligible sellers a return-to-draft action with a single request per activation, status and history refresh, and fixed Portuguese error messages.
- Explain when order credit includes orders in transit, when it comes from the last ERP synchronization, and which figures govern submission.
- Show the server-provided limit and excess share in the finance cards and their decision panels. Show the board notice when the approval ceiling is exceeded and keep rejection available.
- Validate the queue and decision payloads and mirror the behavior with synthetic orders in example mode.
- Scope covers the web orders capability. ERP integration, role changes, order ownership transfer, and backend changes are outside this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orders`: return to draft, order credit provenance, and finance approval ceiling.

## Impact

The web consumes the contract from [backend PR #59](https://github.com/citi-onboarding/pta-back_Equipe-Antonio/pull/59), commit `a5814b03f05e8624ac21e3584378d96253ba7481`. The API authorizes returns, confirms the absence of uncertain deliveries in the ERP, and enforces the ceiling. The web displays received figures and permission flags. No credentials or customer payloads are introduced. The draft web PR depends on the backend PR.
