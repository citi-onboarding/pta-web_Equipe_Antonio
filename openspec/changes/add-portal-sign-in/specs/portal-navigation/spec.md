## MODIFIED Requirements

### Requirement: Portal layout provides shared navigation

The portal SHALL display a menu, a header with the signed-in user's e-mail and a `Sair` control, and a content area for the selected page.

#### Scenario: A user opens a portal page

- **WHEN** a signed-in user opens a portal destination available to their role
- **THEN** the portal displays the menu, the user's e-mail, the `Sair` control, and the destination heading in the content area.

## REMOVED Requirements

### Requirement: The local development preview supports role selection

**Reason**: The portal now identifies the user from the signed-in session (S1-04). A second source of identity in development would let the preview show a role the API never granted, and the selector duplicated what signing in with a seeded test user now provides.

**Migration**: For local review, run the API with its seeded test users (S1-06) and sign in at `/entrar` with the user of the role to inspect.
