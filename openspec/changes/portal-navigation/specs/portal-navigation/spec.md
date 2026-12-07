## ADDED Requirements

### Requirement: Portal views share a responsive visual hierarchy

The portal SHALL present headings, actions, content groups and statuses in a consistent visual order across role-specific screens, including existing views without a dedicated reference board.

#### Scenario: A user views the portal at desktop and phone widths

- **WHEN** a permitted user opens a portal screen in either color scheme at a desktop or phone width
- **THEN** the main heading, controls and content SHALL remain legible and reachable in a coherent layout
- **AND** the page SHALL fit the viewport with local scrolling allowed for two-dimensional information
- **AND** the available navigation and actions SHALL remain those of the existing role and flow

### Requirement: Portal motion respects the user preference

The portal SHALL use brief visual effects to signal screen entry, loading or interaction where appropriate, with stationary alternatives for reduced motion.

#### Scenario: Motion is permitted

- **WHEN** a portal screen opens, content is pending, or a user interacts with a control or a list item and reduced motion is not requested
- **THEN** applicable transitions SHALL briefly indicate the change without blocking interaction
- **AND** pending, selected and keyboard focus states SHALL be discernible

#### Scenario: Reduced motion is requested

- **WHEN** the same views and states appear with reduced motion requested
- **THEN** entry, loading, control and list motion SHALL be suppressed
- **AND** pending, selected and keyboard focus states SHALL remain discernible without motion
