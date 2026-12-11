## ADDED Requirements

### Requirement: Seller and manager unmark contact

Unchecking a contacted customer SHALL call `DELETE /api/v1/churn-risk/{customerCode}/contact`, validate the answer (`customerCode` of the request and `contactedAt: null`) and refresh the list from the server, so the change holds after a reload and for other users. While the request is in flight, other contact clicks MUST be ignored. A failed request MUST keep the contact shown, announce `Não foi possível desmarcar o contato. Tente de novo.` (`role="alert"`) and allow another attempt. An offline click MUST fail at once and MUST NOT be replayed on reconnect. The portal MUST NOT keep contact state in browser storage, and SHALL delete the key `distrilux:risk-contact-overrides` left by older builds when the page loads.

#### Scenario: Unmark is saved on the server

- **WHEN** the seller unchecks a contacted customer and reloads the page
- **THEN** one `DELETE` is sent and the customer is shown without contact before and after the reload

#### Scenario: Unmark fails

- **WHEN** the `DELETE` answers 503
- **THEN** the customer stays checked with its contact date and the row announces the unmark failure

#### Scenario: Old browser override

- **WHEN** the page loads with the old override key in `localStorage`
- **THEN** the key is deleted and the server's contact state is shown
