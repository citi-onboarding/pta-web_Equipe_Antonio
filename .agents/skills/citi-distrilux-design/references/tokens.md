# DistriLux tokens

`assets/tokens.json` is the design system export and `assets/tokens.css` its CSS
form. This page is the readable map: role, both theme values, measured contrast
and the name each platform uses. Contrast ratios were measured (WCAG 2.x
relative luminance), not estimated; re-measure with `better-colors` after any
change.

## Color — product

| Token            | Light                  | Dark                    | Role                                                                                                        | Web utility           | Mobile key      |
| ---------------- | ---------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------- | --------------- |
| `surface`        | `#FFFFFF`              | `#06080C`               | Page background                                                                                             | `bg-surface`          | `surface`       |
| `surface-alt`    | `#EEF1F5`              | `#0E131B`               | Sky gradient end, rails, segmented control track                                                            | `bg-surface-alt`      | `surfaceAlt`    |
| `surface-raised` | `#F7F9FB`              | `#151B25`               | Cards, forms                                                                                                | `bg-surface-raised`   | `surfaceRaised` |
| `ink`            | `#0B1220`              | `#EEF2F7`               | Primary text, "DISTRI"                                                                                      | `text-ink`            | `ink`           |
| `ink-muted`      | `#4B5563`              | `#A3ADBB`               | Secondary text, field labels                                                                                | `text-ink-muted`      | `inkMuted`      |
| `line`           | `#CDD4DD`              | `#2A3340`               | 1px decorative borders and dividers; decorative only: never the only boundary of a field or control (1.5:1) | `border-line`         | `line`          |
| `line-forte`     | `#6B7583`              | `#6B7583`               | Border of fields and controls (3:1 minimum, WCAG 1.4.11)                                                    | `border-line-forte`   | `lineForte`     |
| `azul`           | `#0A4FD6`              | `#4C8DFF`               | Primary button, links, focus ring, "LUX", symbol                                                            | `bg-azul` `text-azul` | `azul`          |
| `azul-hover`     | `#083FAD`              | `#75A7FF`               | Primary button hover / pressed                                                                              | `bg-azul-hover`       | `azulHover`     |
| `on-azul`        | `#FFFFFF`              | `#04101F`               | Text and icons on `azul`                                                                                    | `text-on-azul`        | `onAzul`        |
| `energia`        | `#2F86FF`              | `#7DB5FF`               | Glow, LEDs, energy pulse. Never text                                                                        | `bg-energia`          | `energia`       |
| `energia-halo`   | `rgba(47,134,255,.30)` | `rgba(125,181,255,.32)` | Radial halo behind a lit icon                                                                               | — (CSS var)           | `energiaHalo`   |
| `prata`          | `#A7B0BC`              | `#8E98A6`               | Decorative silver: road edge, rims, off state. Never text                                                   | `bg-prata`            | `prata`         |
| `prata-forte`    | `#6B7583`              | `#B5BEC9`               | Tagline, logo speed lines, muted icons                                                                      | `text-prata-forte`    | `prataForte`    |

## Color — status (added in manual v2, not brand)

| Token               | Light                  | Dark                   | Contrast light · dark |
| ------------------- | ---------------------- | ---------------------- | --------------------- |
| `ok` on `ok-bg`     | `#13683F` on `#E1F3E8` | `#5FD69A` on `#0F2A1D` | 5.9 · 8.5             |
| `warn` on `warn-bg` | `#7A5300` on `#FBEFCF` | `#F0C25A` on `#2E2408` | 6.0 · 9.2             |
| `bad` on `bad-bg`   | `#A3202A` on `#FBE1E3` | `#FF8A8F` on `#3A1215` | 6.1 · 7.3             |

Product meaning: `ok` = active, within credit limit; `warn` = churn risk or
attention; `bad` = blocked by credit, overdue. The mobile app's current
`risk.high` / `risk.medium` map to `bad` / `warn`.

## Color — illustration and constants

Scene tokens (`cidade-longe`, `cidade-perto`, `janela`, `estrada`, `faixa`,
`bau`, `bau-borda`, `cabine`, `vidro`, `chassi`, `pneu`, `farol`) are only for
the login scene and the truck; their values are in `assets/tokens.css`. Brand
constants that do not change with theme:

| Constant      | Value     | Use                                                |
| ------------- | --------- | -------------------------------------------------- |
| `marca-azul`  | `#0A4FD6` | Logo on the truck box, app icon background         |
| `marca-tinta` | `#0B1220` | "DISTRI" on the truck box, one-color print         |
| `marca-prata` | `#6B7583` | Speed lines and tagline on the truck box           |
| `palco`       | `#050807` | Dark stage for brand moments and the co-brand      |
| `citi`        | `#1FD17A` | CITi green — only inside the CITi mark or its glow |

## Measured pairs

| Pair                            | Light                    | Dark |
| ------------------------------- | ------------------------ | ---- |
| `ink` / `surface`               | 18.7                     | 17.8 |
| `ink` / `surface-raised`        | —                        | 15.4 |
| `ink-muted` / `surface`         | 7.6                      | 8.8  |
| `ink-muted` / `surface-raised`  | —                        | 7.6  |
| `azul` / `surface`              | 6.8                      | 6.3  |
| `azul` / `surface-raised`       | —                        | 5.4  |
| `on-azul` / `azul`              | 6.8                      | 6.0  |
| `prata-forte` / `surface`       | 4.7                      | 10.7 |
| `prata-forte` / `surface-alt`   | **4.1 — fails for text** | —    |
| `line-forte` / `surface`        | 4.7                      | 4.3  |
| `line-forte` / `surface-raised` | 4.4                      | 3.7  |
| `prata` / `surface`             | 2.2 — decorative only    | —    |
| `citi` / `palco`                | —                        | 10.0 |

## Type

Families: **Saira** 500/600/700/800 (display) and **Barlow** 400/500/600 (text).
Both are on Google Fonts and on `@expo-google-fonts/*`.

| Style        | Family · weight     | Size / line height     | Tracking | Use                                   |
| ------------ | ------------------- | ---------------------- | -------- | ------------------------------------- |
| `display-xl` | Saira 800           | 54 / 56 (30 on phones) | −0.01em  | Hero title                            |
| `display-lg` | Saira 800           | 40 / 44                | —        | Section title                         |
| `title`      | Saira 700           | 24 / 30                | —        | Card and product titles               |
| `button`     | Saira 700           | 16 / 20                | —        | Buttons                               |
| `eyebrow`    | Saira 600           | 13 / 16, uppercase     | 0.14em   | Overline, colored `azul`              |
| `label`      | Saira 600           | 13 / 16                | —        | Field labels, menu, segmented control |
| `lead`       | Barlow 400          | 18 / 28                | —        | Subtitle, `ink-muted`                 |
| `body`       | Barlow 400          | 16 / 24                | —        | Running text                          |
| `small`      | Barlow 500          | 14 / 20                | —        | Notes, captions, timestamps           |
| `value`      | Barlow 600, tabular | inherits               | —        | Money, CNPJ, codes, quantities        |

## Space, radius, elevation, time

| Group          | Values                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| Space          | 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 (Tailwind 1 · 2 · 3 · 4 · 6 · 8 · 12 · 16)                                |
| Radius         | `sm` 6 (tags, chips) · `md` 10 (buttons, fields) · `lg` 16 (cards) · `pill` 999 (segmented control)           |
| Elevation      | `shadow-raised` only on menus and popovers. Cards use a 1px `line` border, no shadow                          |
| Control height | 48 for buttons and fields; 36 for compact buttons                                                             |
| Duration       | `ui` 200ms (hover, focus, theme) · press 150ms to scale 0.96 · logo ignition 4.4s once · scene loop 22s / 90s |
