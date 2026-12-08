## Purpose

Allows the sales manager and sellers to inspect customers at risk of leaving and record a seller's outreach from the portal.

## ADDED Requirements

### Requirement: Role-appropriate risk list

The portal SHALL show the customers and counts returned for the signed-in user's authorized portfolio. It MUST NOT narrow or widen an API portfolio based on a client-side identity check. It SHALL show each customer's name, band, main reason, last purchase, twelve-month revenue, and contact information; only the manager SHALL see the seller column and seller filter. Low-risk customers MUST NOT appear.

#### Scenario: Manager sees the complete returned list

- **WHEN** a manager opens the page and the source returns high and medium customers from multiple sellers
- **THEN** the page shows them in source order with the seller column, high and medium counts, and revenue formatted from integer cents

#### Scenario: Seller sees only the server-provided portfolio

- **WHEN** a seller opens the page and the server returns only that seller's customers
- **THEN** every returned customer is shown, with no seller column or seller filter, and no request for another seller's portfolio

#### Scenario: Empty and low-risk data

- **WHEN** a valid response has no high or medium customers, or unexpectedly includes a low-risk item
- **THEN** the list shows an empty message for none and never renders the low-risk item

### Requirement: Manager filters and counts

The manager SHALL be able to filter the authorized response by seller and high or medium band. Filter values MUST come only from the response. Counts SHALL reflect the selected seller and SHALL remain independent of the selected band.

#### Scenario: Combined filters

- **WHEN** the manager chooses a returned seller and the high band
- **THEN** only that seller's high-risk customers appear and both high and medium counters describe that seller's customers

#### Scenario: Filtered seller disappears after refresh

- **WHEN** a new valid response no longer contains the selected seller
- **THEN** the seller selection returns to all sellers and the visible list and counts follow the new response

### Requirement: Source and score provenance

The portal SHALL identify example data as example data. It SHALL show the calculation date and the text `Nota provisória: dias sem comprar` when the API's `source` is `days_rule`, and MUST NOT describe a model score as provisional.

#### Scenario: Example and provisional score

- **WHEN** the selected source is `example` and it returns a days-rule score
- **THEN** both the example-data notice and the provisional-score notice appear with the calculation date

#### Scenario: API model score

- **WHEN** the selected source is `api` and the response source is `model`
- **THEN** neither notice appears and the calculation date remains visible

### Requirement: Seller records contact

The seller SHALL be able to record contact for a listed customer and see the returned contact date. A failed request MUST leave the previous contact state visible and allow another attempt. The manager SHALL see existing contact status without this task's action control.

#### Scenario: Successful contact

- **WHEN** a seller activates `Marcar contato feito` for an uncontacted customer and the server confirms the mark
- **THEN** the action is submitted once while pending and the row shows the returned contact date

#### Scenario: Contact request fails

- **WHEN** recording contact fails
- **THEN** the page announces the error, keeps the prior row state, and offers the action again

### Requirement: Validated API and visible request states

The portal SHALL use the protected portal API for the `api` source, validate every list and contact response against the published S3-01 contract, and show loading, error, empty and retry states without silently replacing failed API data with examples.

#### Scenario: Invalid or failed list response

- **WHEN** the API returns a malformed list or the request fails
- **THEN** the page shows `Não foi possível carregar os clientes em risco` and `Tentar de novo`, with no stale customers or example figures

#### Scenario: Retry after failure

- **WHEN** a list request fails and the user activates `Tentar de novo` after the API recovers
- **THEN** the valid list replaces the error state

#### Scenario: Invalid or mismatched contact response

- **WHEN** the contact response violates the published contract or names a different customer than the requested one
- **THEN** the page does not claim a contact was recorded and offers a retry

#### Scenario: Contact time with sub-millisecond precision

- **WHEN** a list or contact response carries a valid `contactedAt` with more than three fractional digits
- **THEN** the page reads it at millisecond precision and shows the contact date instead of failing to render
