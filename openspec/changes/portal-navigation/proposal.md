## Why

S2-27 brings the portal screens in line with the layouts approved by Antonio. Consistent spacing and hierarchy help users scan dense operational screens across roles, and motion gives feedback while respecting the operating system's accessibility preference.

## What Changes

- Adapt all 20 approved web boards to existing portal screens. Use the eight app boards as secondary guidance for narrow layouts.
- Apply the same patterns to existing screens and states without their own boards, including order and triage details, order editing, and access and error pages.
- Refine shared navigation, headings, surfaces, forms, lists, and feedback in both color schemes. Provide restrained motion for entry, loading, and interaction where it conveys a state change. Keep feedback visible with reduced motion.
- Limit changes to web presentation. The identity migration, native app, feature behavior, business rules, data, routing, authorization, integrations, and backend are out of scope.

## Capabilities

### New Capabilities

### Modified Capabilities

- `portal-navigation`: Consistent presentation across the signed-in portal and motion that respects user preferences.
- `auth`: Responsive presentation and perceptible sign-in feedback with reduced motion.

## Impact

- Applies to web route views, shared UI and styles, and the automated checks that cover them.
- Business and security impact: improved readability and feedback while existing role permissions and actions remain intact.
- API and dependency impact: none. Prototype labels and sample values do not define portal data or behavior.
