# churn-risk Specification

## Purpose

Allows the sales manager and sellers to inspect customers at risk of leaving, track how much twelve-month revenue already has recorded contact, and record outreach from the portal.

## Requirements

### Requirement: Role-appropriate risk list

The portal SHALL show the customers and counts returned for the signed-in user's authorized portfolio. It MUST NOT narrow or widen an API portfolio based on a client-side identity check. It SHALL show the page heading with eyebrow `Ritmo de compra · calculado em dd/mm` (or `Ritmo de compra` before data loads) and the approved prototype subtitle. It SHALL show each customer's name, segment, code, a `Ver ficha` link to `/clientes/{customerCode}`, band, main reason, last purchase, twelve-month revenue (including negative signed values when returned by the API), and contact information; only the manager SHALL see the seller column and seller filter. Empty seller names returned by the API SHALL render as `Sem vendedor` without creating a blank filter option. Low-risk customers MUST NOT appear.

#### Scenario: Manager sees the complete returned list

- **WHEN** a manager opens the page and the source returns high and medium customers from multiple sellers
- **THEN** the page shows them in source order inside the shared data table with attention bars on high-risk rows, the seller column, `Ver ficha` links, high and medium counts, and revenue formatted from signed integer cents

#### Scenario: Seller sees only the server-provided portfolio

- **WHEN** a seller opens the page and the server returns only that seller's customers
- **THEN** every returned customer is shown, with no seller column or seller filter, and no request for another seller's portfolio

#### Scenario: Empty seller name and negative twelve-month revenue

- **WHEN** the API returns a customer whose `seller` is empty and whose `revenue12mCents` is negative
- **THEN** the page accepts the response, renders `Sem vendedor` and the signed currency amount without failing contract validation, omits the blank seller from the seller filter, and does not let the negative amount break the revenue-at-stake bar

#### Scenario: Empty and low-risk data

- **WHEN** a valid response has no high or medium customers, or unexpectedly includes a low-risk item
- **THEN** the list shows `Nenhum cliente em risco no momento.` for none and never renders the low-risk item

### Requirement: Revenue at stake card

The portal SHALL display the `Faturamento em jogo` card summarizing the portfolio filtered by seller: `R$ X de R$ Y já com contato registrado`, a segmented bar with one block per positive-revenue customer sized proportionally to twelve-month revenue (distinguishing high risk without contact, medium risk without contact, and contacted customers with a bolt icon), and an accessible legend.

#### Scenario: Contact updates revenue at stake

- **WHEN** a customer with positive twelve-month revenue has contact confirmed
- **THEN** the card's contacted revenue figure and segmented bar update immediately to include that customer's twelve-month revenue

### Requirement: Filters and counts

The manager and seller SHALL be able to filter the authorized response by band (`Todas as faixas`, `Risco alto`, `Risco médio`) inside the shared filter panel. The manager SHALL also be able to filter by seller (`Todas as carteiras` plus non-empty returned seller names). Filter values MUST come only from the response. High and medium counts SHALL reflect the selected seller and SHALL remain independent of the selected band, alongside the client and contacted count (`X clientes · Y com contato`).

#### Scenario: Combined filters

- **WHEN** the manager chooses a returned seller and the high band
- **THEN** only that seller's high-risk customers appear and both high and medium counters describe that seller's customers

#### Scenario: Filtered seller disappears after refresh

- **WHEN** a new valid response no longer contains the selected seller
- **THEN** the seller selection returns to all sellers and the visible list and counts follow the new response

#### Scenario: No match for active filters

- **WHEN** the portfolio has customers but the active filter leaves none visible
- **THEN** the page shows `Nenhum cliente em risco para os filtros selecionados.`

### Requirement: Source and score provenance

The portal SHALL identify example data as example data using the shared sample notice. Example dates SHALL be derived relative to the current Recife business day so every `lastPurchaseOn` matches its `mainReason` within the days-rule windows (60–89 days for high, 30–59 for medium). The portal SHALL show the calculation date and the text `Nota provisória: dias sem comprar` when the API's `source` is `days_rule`, and MUST NOT describe a model score as provisional.

#### Scenario: Example and provisional score

- **WHEN** the selected source is `example` and it returns a days-rule score
- **THEN** both the example-data notice and the provisional-score notice appear with the calculation date, and example contact marks persist across route remounts in the same tab cache until sign-out

#### Scenario: API model score

- **WHEN** the selected source is `api` and the response source is `model`
- **THEN** neither notice appears and the calculation date remains visible

### Requirement: Seller and manager record contact

Both the seller (`Já falei`) and the manager (`Vendedor já falou`) SHALL be able to record contact for an uncontacted customer through `POST /api/v1/churn-risk/{customerCode}/contact` and see the returned contact date (`Contato em dd/mm...`, without invented authorship) plus a status toast (`role="status"`). While a contact request is in flight, repeated clicks MUST be ignored synchronously, other contact buttons MUST be disabled, and concurrent list refetches MUST be cancelled before updating the cache so they cannot overwrite the confirmed contact. A failed request MUST leave the previous contact state visible, announce an error (`role="alert"`), and allow another attempt.

#### Scenario: Successful contact by seller or manager

- **WHEN** a seller activates `Já falei` or a manager activates `Vendedor já falou` for an uncontacted customer and the server confirms the mark
- **THEN** the action is submitted once while pending, other contact actions are disabled during the request, the row shows the returned contact date without an invented author, and a status toast confirms the recorded contact

#### Scenario: Contact request fails

- **WHEN** recording contact fails
- **THEN** the page announces the error, keeps the prior row state, and offers the action again

### Requirement: Validated API and visible request states

The portal SHALL use the protected portal API for the `api` source, validate every list and contact response against the published S3-01 contract, deny `FINANCE` and `ADMIN` without issuing any churn-risk request, clear cached churn-risk data on sign-out, and show loading, error, empty and retry states without silently replacing failed API data with examples.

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

#### Scenario: Unauthorized roles make no API request

- **WHEN** a signed-in FINANCE or ADMIN user navigates to `/clientes-em-risco` in `api` mode
- **THEN** the portal displays the no-access page and sends zero requests to `GET /api/v1/churn-risk`
