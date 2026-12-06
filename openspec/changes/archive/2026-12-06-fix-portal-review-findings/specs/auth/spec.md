## MODIFIED Requirements

### Requirement: Customer data never survives a user change

The portal MUST discard the previous user's customer cache, search text and rendered data when a session ends, before rendering a subsequent signed-in user's data. Search text left in the tab's history by the previous user MUST NOT be shown or searched for the next user.

#### Scenario: User B signs in after user A leaves

- **WHEN** user A signs out from a customer record and user B signs in in the same tab
- **THEN** no name, figure or search text of A is visible before B's own requests answer
- **AND** A's token is never sent on B's requests

#### Scenario: Back button after a user change

- **WHEN** user A signs out after searching customers and user B signs in in the same tab and goes back to A's customer list entry
- **THEN** no search text of A appears and no request carries it
