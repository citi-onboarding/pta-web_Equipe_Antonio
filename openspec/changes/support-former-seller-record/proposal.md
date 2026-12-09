## Why

The portal rejects S2-21's customer record response after a seller transfer, leaving the former seller with an error instead of the titles from their service period. DistriLux also asked for a blocked-order explanation directly below the record header this week.

## What Changes

- **BREAKING**: require the S2-21 `access` discriminator and `titles` array on customer records; accept FULL and FORMER_SELLER shapes and reject inconsistent sensitive fields.
- Show a former seller the current seller, the restricted-history notice, and only returned titles; withhold credit, overdue summary, and order action.
- Show the ERP title list for all authorized record viewers, with status determined from payment and the server's Recife `asOf` date.
- Highlight FULL order blocks below the header with the existing reason copy, while retaining the copy below the order action.
- Add an invented former-seller example with matching search and access rules.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `customer-lookup`: record contract, former-seller visibility, titles, examples, and blocked-order presentation.

## Impact

The web customer lookup schema, sample source, detail route, components and tests change. No new dependency or backend edit is needed. The new portal requires S2-21's API response, so the back must be released first. The API decides authorization, title membership and credit; the browser validates and displays only its allowed variant.
