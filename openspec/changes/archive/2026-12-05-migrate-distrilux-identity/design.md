## Context

See `proposal.md` for motivation. The portal currently centralizes its starter theme in `src/shared/styles/globals.css`, with presentation spread across shared UI, the app shell, sign-in, and existing feature screens. The approved design contract is `.agents/skills/citi-distrilux-design/`; this migration must preserve current route, role, session, API and accessibility behavior.

## Goals / Non-Goals

**Goals:**

- Define the portal's global theme from the approved `surface`, `surface-alt`, `surface-raised`, `ink`, `ink-muted`, `line`, `line-forte`, `azul`, `azul-hover`, `on-azul`, `energia`, `prata`, `prata-forte`, `ok`, `warn`, `bad`, and paired status-background tokens.
- Use Saira for structure and Barlow for reading, with self-hosted font files; use the approved DistriLux logo asset and semantic shared UI variants.
- Keep the interface aligned with the operating system's light/dark preference and responsive at phone and desktop widths.
- Prove token use and the visual/accessibility contract across existing routes and role fixtures.

**Non-Goals:**

- Manual theme override or persisted theme preference, animated login scene, new portal behavior, or changes to route and role composition.
- API, authentication, session, business-rule, content-meaning, or data changes.

## Decisions

1. **Use the approved CSS token values as the only product palette.** Map them to semantic Tailwind utilities through the global theme and set Tailwind's default color namespace to `initial`; allow only explicitly needed neutral keywords. This makes default palette utilities unavailable and gives both themes one semantic class vocabulary. An alternative was to retain the starter palette and override individual screens, which would leave inconsistent and difficult-to-audit values.
2. **Switch theme values through CSS `prefers-color-scheme`.** Set light values on `:root` and dark values in the system dark media query, with no product theme state. This follows the task's system-only scope and avoids storing a preference. The design skill supports explicit overrides for broader brand work, but this task excludes that control.
3. **Self-host the approved Saira and Barlow weights.** Use the `@fontsource/saira` weights 500, 600, 700 and 800 and `@fontsource/barlow` weights 400, 500 and 600, loaded from `src/main.tsx`. This avoids third-party requests and CSP changes. A Google Fonts link was considered but rejected because it introduces a runtime external request.
4. **Use semantic shared components and the checked-in logo paths.** Migrate Button, Card, StatusChip, navigation, drawer, page heading and existing field surfaces to token utilities; statuses always pair the `ok`, `warn` or `bad` color/background with an icon and text. Render the approved SVG asset rather than redrawing or retyping the mark. This avoids one-off screen styling and preserves brand roles.
5. **Keep business capabilities unchanged and opt out of delta specs.** The task changes visual implementation only; no observable business requirement changes. Existing in-flight capability specifications remain authoritative and are not edited. Automated tests will verify the visual contract and unchanged route/role behavior.
6. **Add a source guard and route/theme/viewport browser coverage.** The guard rejects default palette utilities and literal colors in UI source while allowing global token definitions and approved brand assets. Playwright + axe coverage exercises the existing routes and role fixtures at 390 px and 1280 px in light and dark schemes, checks overflow and token styling, and captures the required screenshots.

## Risks / Trade-offs

- [Global tokens affect every route] → migrate shared primitives and screens against the full route matrix, checking light/dark and phone/desktop combinations.
- [Status colors can be mistaken for brand or shown by color alone] → use paired semantic background, icon and label for every status; never use `azul` as a status.
- [Some controls may have insufficient visible boundaries after palette removal] → use `line-forte` for interactive control borders and validate with axe and visual review.
- [Font package weights or CSS imports can increase bundle size or fail to load] → include only approved weights, self-host, and verify production build and browser rendering.
- [Existing screen density can overflow at phone width] → adjust responsive layout and spacing using the approved 4/8/12/16/24/32/48/64 px scale without changing content or behavior.
- [Visual-only requirements do not alter capability specs] → keep `skip_specs: true` and encode the acceptance contract in source guard, unit, and browser tests.
