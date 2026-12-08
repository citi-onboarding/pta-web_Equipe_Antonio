---
title: ADR-0012
status: accepted
date: 2026-12-07
owners: [Antonio]
tags: [design, accessibility, privacy, web]
supersedes: null
superseded_by: null
---

# 0012: Stored theme choice and animated sign-in scene

## Context

[ADR-0007](0007-distrilux-web-identity-and-system-theme.md) made the portal follow the operating system's color scheme and left a manual theme and an animated sign-in scene out of that migration, to be considered separately. The prototype that Antonio approved for the portal has both: a theme control in the menu, and a sign-in page that is always dark, with a moving city, road and truck. On 2026-12-07 Antonio decided that the portal has to reproduce the prototype.

Three constraints shape the answer. The content security policy accepts only external scripts and styles, so the usual inline script that sets the theme before the first paint is not available. Until now the portal kept nothing in local storage, and the privacy tests enforced it. The portal has to keep AA contrast and respect reduced motion.

## Decision

- The portal follows the system's color scheme until the person chooses light or dark in the menu. This complements ADR-0007, whose other decisions stay in force.
- The choice is stored in local storage under `distrilux.theme`, and the state of the collapsible menu under `distrilux.menu`. These are the only two keys the portal may write there. They hold fixed words, never user or business data, and signing out keeps them. Reading and writing tolerate blocked storage, and an unknown value counts as no choice.
- A `data-theme` attribute on the root element carries the choice, and its absence means the system. The dark values apply under `prefers-color-scheme: dark` unless the root says `light`, and under any element with `data-theme="dark"`, so a subtree can be dark on a light page. The portal's own module applies the choice before the first render. No inline script or style is added.
- The sign-in page is always dark and carries the animated scene. The scene is decorative vector art drawn with theme tokens, hidden from assistive technology, with a pause control, and still under reduced motion. No animation library is added.
- `surface-raised` becomes white in the light theme, with a soft shadow under cards, because the shell's background is now tinted. This changes a value that ADR-0007 took from the v2 identity.

## Consequences

### Positive

- People can read the portal in the theme that suits them, whatever the machine they share.
- The portal matches what DistriLux approved.
- The content security policy stays as strict as before.

### Negative

- The dark values are written twice in the stylesheet, because CSS cannot join a media query and an attribute in one rule. A test keeps the two blocks equal.
- Local storage is no longer empty. The tests that guard against stored customer data have to list the two allowed keys exactly.
- The theme is a setting of the browser, so it does not follow the person to another machine.
- The scene adds markup and continuous motion to the most visited page, and has to be checked with reduced motion.

## Alternatives considered

### Keep only the system's theme

Rejected because the approved prototype has the choice and sellers may use machines whose system theme they do not control.

### Store the choice on the server, with the account

Rejected because it needs a new API route for a cosmetic preference, and the sign-in page would not know it.

### Apply the theme with an inline script

Rejected because it would need a hash or an exception in the content security policy.

### Keep the choice in session storage

Rejected because it would be lost with every tab, which is when people would notice it.

## References

- [OpenSpec proposal](../../openspec/changes/archive/2026-12-08-portal-navigation/proposal.md)
- [OpenSpec design](../../openspec/changes/archive/2026-12-08-portal-navigation/design.md)
- [S2-27 change summary](../changes/portal-navigation.md)
- [ADR-0005, portal hosting and content security policy](0005-portal-hosting-on-vercel.md)
- [ADR-0007, web identity and system theme](0007-distrilux-web-identity-and-system-theme.md)
- [DistriLux design skill](../../.agents/skills/citi-distrilux-design/SKILL.md)
