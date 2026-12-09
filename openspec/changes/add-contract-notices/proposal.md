## Why

Managers need to see contracts approaching or past their notice deadline, and sellers need the corresponding notices for customers in their portfolio. The API already owns qualification, deadline calculation, portfolio filtering, and notice wording, so the portal must present its results without changing those decisions.

## What Changes

- Add a contract notice strip to the manager's contracts page and the seller's customer page, preserving the API order and server-provided text and links.
- Add a manager-only count to the Contracts navigation entry; sample notices contribute when the contracts page also uses examples.
- Support invented sample notices until the notices API is available, and keep page content usable when the notices request fails.
- Add a public `VITE_NOTICES_SOURCE` setting and document the API rollout conditions.
- Out of scope: deadline or urgency calculations, notice sorting, seller contract lists, finance notices, push, and email.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `contracts`: show server-provided contract notices on the manager's contracts page and seller's customer page, with sample-mode, failure, and destination-safety behavior.
- `portal-navigation`: show an accessible manager-only count for contract notices from the matching page source.

## Impact

The web portal adds a validated consumer for `GET /api/v1/notices`; there is no API or dependency change. The API remains responsible for role filtering, notice eligibility, ordering, dates, and message content. UI links are restricted to approved portal routes, and failed or invalid notice responses do not affect the contracts list or customer search. The new Vite setting is public configuration and contains no credentials.
