---
title: ADR-0007
status: accepted
date: 2026-11-30
owners: [Bruno Rodrigues]
tags: [design, accessibility, web]
supersedes: null
superseded_by: null
---

# 0007: DistriLux web identity tokens and system theme

Accepted on 2026-12-06, approved by Antonio.

## Context

The portal's starter styles span the shell, authentication and multiple business features. The approved DistriLux v2 identity supplies semantic colors, type roles, logo assets and light and dark values. A shared decision keeps those features consistent and accessible while preserving existing product behavior.

## Decision

- Define approved semantic color and radius values in the shared web theme, with light values by default and dark values selected by `prefers-color-scheme`. Disable Tailwind's default color palette, retaining only required neutral keywords.
- Use Saira for structural text and Barlow for reading, with approved weights bundled through `@fontsource` packages. Render the approved logo paths through a shared theme-aware component.
- Use shared controls and semantic status colors, pairing statuses with an icon and label. Check token usage and browser behavior across themes and viewport sizes.
- Follow the operating system theme for this migration. Do not add a persisted theme override or animated login scene in S1-I02.

## Consequences

### Positive

- Shared theme values and assets keep the identity consistent across features and allow system theme changes without application state.
- Self-hosted fonts avoid runtime requests to a third-party font service.
- Semantic status colors and automated checks support accessible, consistent presentation.

### Negative

- Shared token changes can affect the entire portal and require cross-route visual and accessibility checks.
- Font packages and assets increase build output and must be maintained as dependencies.
- People cannot select a portal theme independently of their operating system in this scope.

## Alternatives considered

### Keep the starter palette and update screens separately

Rejected because separate choices would leave inconsistent screens and make future identity changes harder to audit.

### Load fonts from a third-party service

Rejected because it adds a runtime external request and a content-security-policy dependency.

### Provide a manual, persisted theme and animated login scene

Excluded by the task owner for this migration. Both add interface state or motion beyond the approved system-only scope and can be considered separately.

## References

- [OpenSpec proposal](../../openspec/changes/archive/2026-12-05-migrate-distrilux-identity/proposal.md)
- [OpenSpec design](../../openspec/changes/archive/2026-12-05-migrate-distrilux-identity/design.md)
- [S1-I02 change summary](../changes/migrate-distrilux-identity.md)
- [DistriLux design skill](../../.agents/skills/citi-distrilux-design/SKILL.md)
- [ADR-0012, which later added the theme choice and the sign-in scene](0012-stored-theme-choice-and-sign-in-scene.md)
