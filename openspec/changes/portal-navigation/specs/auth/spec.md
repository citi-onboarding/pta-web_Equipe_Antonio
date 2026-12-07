## ADDED Requirements

### Requirement: Sign-in presentation remains usable across themes and motion preferences

The sign-in view SHALL preserve the visual hierarchy of the existing form across color schemes and viewport widths, and SHALL convey submission progress without relying on animation.

#### Scenario: A user opens and submits the sign-in form

- **WHEN** a user opens the sign-in view and submits valid fields at phone or desktop width in either color scheme
- **THEN** the heading and form SHALL be legible and reachable
- **AND** the in-progress feedback SHALL be visible while the existing submission is pending
- **AND** when reduced motion is requested, the feedback SHALL remain visible without movement
