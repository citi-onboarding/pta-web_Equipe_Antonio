## Why

The existing portal still uses the starter visual system, so its screens do not reflect the approved DistriLux identity. Migrating the shared visual foundation now gives every current screen a consistent, responsive presentation while preserving the portal's existing product behavior.

## What Changes

- Replace the starter palette, typography and component styling with approved DistriLux v2 tokens across the existing portal.
- Support the operating system's light and dark color schemes and phone and desktop layouts.
- Use approved self-hosted fonts and the checked-in DistriLux logo assets.
- Add automated token, accessibility, visual and responsive coverage for the migrated surfaces.
- Preserve routes, role behavior, content, authentication, API behavior and accessibility contracts.
- Exclude manual theme selection, persisted theme preference and the animated login scene.

## Capabilities

### New Capabilities

None. This is a visual implementation migration; it does not introduce a new business capability.

### Modified Capabilities

None. Observable business behavior and existing capability requirements remain unchanged. This change opts out of delta specs with `skip_specs: true`.

## Impact

- Affects global styling, shared UI, the application shell, sign-in and all existing route and feature presentation surfaces, plus their automated tests.
- May add self-hosted font packages and corresponding lockfile entries; no runtime third-party font requests are introduced.
- No API contract, security boundary, role, session, data, or business-rule changes.
- The migration affects multiple features through shared tokens and components, so its cross-cutting design decisions will be evaluated for an ADR during consolidation.
