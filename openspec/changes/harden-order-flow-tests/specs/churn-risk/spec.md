## ADDED Requirements

### Requirement: Offline contact actions are not replayed after reconnection

A failed offline contact request SHALL leave the previous contact state visible, show the existing row error, and release the contact action. Reconnection SHALL NOT submit the request again; only a deliberate later click may retry it.

#### Scenario: Contact recording fails while offline

- **WHEN** a seller or manager records contact while offline and the request fails
- **THEN** the row shows its existing error, all contact controls become usable again, reconnection does not repeat the request, and one later explicit click may record contact
