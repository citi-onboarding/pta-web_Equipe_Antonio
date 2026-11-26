---
name: citi-distrilux-design
description: Apply the DistriLux visual identity (v2, "luz") to the web portal and the mobile app — tokens, Saira + Barlow type, the D-with-bolt logo, the CITi co-brand, the login scene, status colors and motion. Use when building or restyling any screen, component, logo, icon, empty state or copy for DistriLux, when porting the design tokens into code, or when someone asks how something should look in this project.
argument-hint: "[web | mobile] [screen or component]"
---

# DistriLux design — build the brand into the product

You turn the DistriLux identity into code for this repository. The brand decides
_what_ things look like; the installed `better-*` skills decide _how well_ they
are built. This skill holds only what is specific to DistriLux. It does not
restate generic UI rules, and it never overrides the repository's workflow.

Read `../citi-playbook/references/language.md` for the language contract: talk
to the person in Brazilian Portuguese, write code, comments and specs in English.
Interface copy shown to users is Brazilian Portuguese.

## Sources of truth, in order

1. The person's own words in this conversation.
2. `assets/tokens.json` and `assets/tokens.css` in this skill — the DistriLux
   design system tokens. Every color, size, radius and duration comes from here.
3. `references/brand.md` — logo, co-brand, scene, motion signature, voice.
4. The platform reference: `references/web.md` or `references/mobile.md`.
5. The brand manual (`identidade-DistriLux/manual-de-marca.html` in the team
   folder) — the visual explanation for people. When it disagrees with the
   tokens, the tokens win and the manual is out of date.

## Workflow

The repository flow in `AGENTS.md` (sections "OpenSpec and documentation",
"SDD Flow" and "TDD Flow") governs every code change, including a visual one.
This skill plugs into that flow; it does not replace it.

1. **Bound the change.** A new screen, a restyle or a token migration starts
   with `citi-task-spec` and an OpenSpec change. Name the capability after the
   business (for example `client-credit`), never after the visual element.
2. **Read before writing.** Open the platform reference and the project's
   current tokens file (`src/shared/styles/globals.css` on web,
   `src/styles/tokens.json` on mobile). If the project tokens still hold the
   pre-v2 values, the first change is the token migration described in the
   platform reference — do not paint v2 colors on top of v1 tokens.
3. **Map, never invent.** Every value maps to a token. A value with no token is
   rounded to the nearest one and listed in your report; a new token is a
   decision for the person, not for you.
4. **Build with the existing components** (`Button`, and whatever
   `src/shared/ui/` holds on web or `src/shared/components/` on mobile). A
   visual variant goes into the component's variant API, not into a one-off
   class string at the call site.
5. **Test the visual contract**, inside `citi-tdd-cycle`: accessible names,
   status label text, and the no-literal-colors guard (mobile gets
   `test/literal-colors.ts` with S1-03; web gets an equivalent when the first
   feature ships).
6. **Review** with the owner skills below, then report.

## Who decides what

| Question                                                        | Owner                  |
| --------------------------------------------------------------- | ---------------------- |
| Which DistriLux color, font, logo version, illustration or tone | this skill             |
| Contrast measurement, palette steps, token naming               | `better-colors`        |
| Whether a pair passes, focus, ARIA, forms, reduced motion       | `better-accessibility` |
| Type scale rendering, tabular numbers, wrapping, truncation     | `better-typography`    |
| Grouping, spacing rhythm, breakpoints, reading order            | `better-layout`        |
| Radius nesting, shadows vs borders, icon stroke and states      | `better-ui`            |
| Durations, easing, enter/exit, press feedback                   | `better-motion`        |
| Labels, errors, empty states, confirmations                     | `better-writing`       |
| Building from a Figma file or screenshot                        | `build-design`         |
| A whole-screen review                                           | `better-interface`     |

If those skills are not installed on this machine, apply the brand rules here
and say in the report which checks were not run.

## Brand rules that are not negotiable

- **One accent.** Blue (`azul`) marks the single primary action, links, focus
  and the "LUX" of the logo. One filled blue button per screen; secondary
  actions are outlined.
- **Status is not brand.** Active, at-risk and blocked use `ok`, `warn`, `bad`
  with their `-bg` pair, always with an icon _and_ a text label. Never blue.
- **`energia` and `prata` are never text.** They are glow, LEDs, roads, rims and
  disabled strokes. Readable silver is `prata-forte`, and in light mode only on
  `surface` or `surface-raised` (4.1:1 on `surface-alt` fails).
- **Saira for structure, Barlow for reading.** Saira 600–800 for titles, labels,
  buttons, eyebrows and the tagline; never for a paragraph. Barlow 400–600 for
  body, values and inputs. Money, CNPJ, order numbers and quantities use
  tabular numbers.
- **Both themes, dark as stage.** Product screens follow the system theme and
  support an explicit override. Brand moments (login, splash, presentation,
  co-brand) may fix the dark stage on purpose.
- **The logo is an asset, not a drawing.** Render it from
  `assets/logo-paths.json` or the SVG files; never retype paths, recolor parts
  outside the roles in `references/brand.md`, stretch, or add effects.
- **Glow only on dark.** The blue halo behind the symbol and "LUX" exists only on
  the dark stage and only on the large lockup.
- **Motion has one signature moment** — the logo ignition — and it runs only on
  brand screens. Inside the product, motion answers an action and nothing else.

## Before you finish

| You notice                                                                     | Fix                                                                        |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| A hex, `rgb()` or Tailwind palette color (`blue-600`, `zinc-*`) in a component | Replace with the token utility                                             |
| Two filled blue buttons on one screen                                          | Demote one to the outlined variant                                         |
| A status shown only by color                                                   | Add the icon and the label                                                 |
| `prata`, `energia` or `line` used for text                                     | Use `ink-muted` or `prata-forte`                                           |
| A form field or control outlined only with `line`                              | Use `line-forte`; `line` is decorative (1.5:1)                             |
| A web class with `-[--name]`                                                   | Use a token utility or `-(--name)`                                         |
| Saira below 13px, below weight 600, or in running text                         | Switch to Barlow                                                           |
| A logo built from text or a retyped path                                       | Use the `Logo` component fed by `logo-paths.json`                          |
| Glow, gradient or shadow on the logo over a light surface                      | Remove it                                                                  |
| Animation with no `prefers-reduced-motion` / `AccessibilityInfo` path          | Start at the final state when motion is reduced                            |
| Copy with "Oops", exclamation marks or a promise the portal cannot keep        | Rewrite with `better-writing` and the voice table in `references/brand.md` |

## Report

Answer in Portuguese. List what was built, every value rounded to a token, any
brand rule you had to bend and why, the checks from the owner skills you ran,
and — marked `Não verificado` — every check you could not run (for example, no
device or browser to see both themes).
