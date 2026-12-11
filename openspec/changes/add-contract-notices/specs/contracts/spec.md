## ADDED Requirements

### Requirement: Contract notice warnings preserve server decisions

The portal SHALL show contract notices returned by the notices source to MANAGER on the contracts page and to SELLER on the customer page. It SHALL preserve the received order, server title, detail, and permitted portal destination; it SHALL NOT calculate deadlines, filter by seller, or sort notices. Finance-order and unknown notice kinds SHALL not appear as contract notices.

#### Scenario: Manager sees contract notices in server order

- **WHEN** a manager receives pending and overdue contract notices in a particular order mixed with finance and unknown kinds
- **THEN** only the contract notices appear in their received order with the server title, detail, deadline, and safe link

#### Scenario: Seller sees their server-provided customer notice

- **WHEN** a seller opens Customers with a notice response filtered by the server
- **THEN** each contract notice appears with its server detail and customer-record link, and remains visible while the seller changes the customer search

#### Scenario: Empty or finance-only response

- **WHEN** the response contains no contract notices
- **THEN** no contract notice strip appears

#### Scenario: Unsafe destination

- **WHEN** a notice contains an external, malformed, or role-forbidden destination
- **THEN** its detail appears as plain text without a link

#### Scenario: Invalid response

- **WHEN** the notices endpoint returns a malformed envelope, blank detail, or invalid civil date
- **THEN** no notice strip appears and the existing page content remains available

#### Scenario: Notices request fails

- **WHEN** the notices request fails initially or after a prior success
- **THEN** the notices area shows “Não foi possível carregar os avisos” and “Tentar de novo” while the contracts list or customer search remains usable
- **AND** activating the action retries the notices request and renders the recovered notices after a successful response

#### Scenario: Sample notices are labelled

- **WHEN** a page and notices source both use sample mode
- **THEN** invented contract notices appear with a sample label and no API request is sent

#### Scenario: Source modes do not mix

- **WHEN** a page's data source and notices source use different modes
- **THEN** no notice strip appears and no notices request is sent for that page

#### Scenario: Seller sample destination opens the sample customer

- **WHEN** a seller opens the sample notice for Obras Pitanga
- **THEN** the notice links to the invented sample customer record

#### Scenario: Other roles do not see seller notices

- **WHEN** MANAGER or FINANCE opens the customer page, or a role outside MANAGER and SELLER opens a relevant page
- **THEN** no contract notice strip or page-level notices request is made

#### Scenario: Session changes do not leak notices

- **WHEN** one seller signs out and another user signs in in the same tab
- **THEN** the first user's notice is not displayed to the second user

#### Scenario: Sample notice layouts remain accessible

- **WHEN** the manager contracts page and seller customer page are checked at phone and desktop widths in light and dark schemes
- **THEN** axe reports no violation and neither page has horizontal scrolling

#### Scenario: Contract list order remains unchanged

- **WHEN** contracts arrive out of date order
- **THEN** the table preserves the source order
