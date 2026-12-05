## Why

S1-02 gives the DistriLux web portal a common navigation layout so each role can reach its starting page and the sections relevant to its work. The layout lets S1-04, S1-07, and S1-14 build on the same structure.

## What Changes

- Introduce a shared portal layout with a header, content area, and role-specific menu that opens as a drawer on mobile.
- Register ten placeholder pages and a landing page for each of the four roles.
- Use one address for orders and show the appropriate label and title for the current role.
- Translate the existing not-found page to Portuguese.
- Close the mobile drawer when the viewport reaches desktop width so the desktop menu can receive input.
- Add browser coverage for changing the development preview profile, reloading, and opening an independent tab.
- Close the mobile drawer when the user clicks its backdrop, while keeping clicks inside the drawer available for interaction.
- Show a role-specific no-access page for known destinations outside the user's menu.
- Give sellers access to the existing Clientes em risco destination as listed in PRD section 10.1 and US-028 and confirmed by DistriLux on 2026-11-25.

### In Scope

The portal layout, menu visibility, landing pages, placeholder destinations, the no-access screen, and the not-found screen.

### Out of Scope

The sign-in flow, the sign-out action assigned to S1-07, order listings and filters, data loading for the placeholder pages, and the manager's mobile app.

## Capabilities

### New Capabilities

- `portal-navigation`: Role-specific portal menus, landing pages, and the mobile navigation drawer.

### Modified Capabilities

None.

## Impact

- The portal uses its existing frontend dependencies and routing infrastructure.
- Menu visibility governs what is shown in the UI. Production authorization remains the responsibility of the authentication and API layers.
- The change adds no API endpoints or API contract changes.
