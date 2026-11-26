# DistriLux brand — logo, co-brand, scene, motion, voice

## Logo

Assets live in `assets/`. Every file colors its parts through CSS custom
properties with a fallback, so the same file works as `<img>` (fallback colors)
and inline (themeable):

| Part id      | Role token                           | Custom property |
| ------------ | ------------------------------------ | --------------- |
| `dl-linhas`  | `prata-forte`                        | `--dl-linhas`   |
| `dl-simbolo` | `azul` (evenodd: the bolt is a hole) | `--dl-simbolo`  |
| `dl-distri`  | `ink`                                | `--dl-distri`   |
| `dl-lux`     | `azul`                               | `--dl-lux`      |
| `dl-tagline` | `prata-forte`                        | `--dl-tagline`  |

| File                                              | When                                                  |
| ------------------------------------------------- | ----------------------------------------------------- |
| `distrilux-logo.svg`                              | Light surfaces (fallbacks are light values)           |
| `distrilux-logo-escuro.svg`                       | Dark surfaces and the stage                           |
| `distrilux-logo-sem-tagline*.svg`                 | Lockup narrower than 120px / 30mm                     |
| `distrilux-logo-mono.svg`                         | One color via `currentColor` (print, fax, emboss)     |
| `distrilux-logo-branco.svg`                       | White on blue or on photos                            |
| `distrilux-simbolo.svg`                           | The D alone: under 64px wide, avatars                 |
| `distrilux-app-icon.svg`, `distrilux-favicon.svg` | App icon and favicon: white D on `marca-azul`         |
| `logo-paths.json`                                 | Path data for the `Logo` components on web and mobile |

Rules:

- Clear space: 24 units (half the D height) left and right, 16 above and below,
  in the 291×64 viewBox.
- Minimum: full lockup 120px / 30mm. Below that drop the tagline; below 64px use
  the symbol alone.
- Only these recolors: the roles above, mono, or white. Never swap DISTRI and
  LUX colors, never yellow "electric" recolors, never stretch, rotate, outline,
  or add shadow. Glow only on dark and only on the large lockup.
- Accessible name: `DistriLux` (with tagline: `DistriLux, materiais elétricos`).
  When the logo sits next to visible text that already says DistriLux, hide it
  from assistive tech instead.

## CITi co-brand

`citi-logo.svg` (fill `--citi-cor`, fallback `#1FD17A`), `citi-logo-mono.svg`
(`currentColor`) and `citi-logo-branco.svg`. Used inline, the SVG's `--citi-cor`
property takes the `citi` token (`var(--citi)`); as an `<img>` the fallback
applies. Part ids: `citi-c`,
`citi-haste-i`, `citi-ponto-i`, `citi-t-onda`, `citi-ponto-i2`. The vector was
traced from `logo_citi.png`; replace it with CITi's official vector when the
team receives one, keeping the ids.

Lockup "DistriLux <> CITi", from the kickoff deck:

- Stage `palco` `#050807`, 48px dot grid at 7% `ink`, thin diagonal hairlines.
- CITi green glow rises from the bottom-left; DistriLux blue glow falls from the
  top-right. Each glow stays on its brand's side.
- Both marks at the same visual height; the `<>` connector in `prata`, Saira 600.
- No color crosses: green never enters the DistriLux mark, blue never the CITi
  mark. In video, the energy pulse may run green → blue along the baseline.

## The scene (login and brand screens)

A DistriLux truck drives through a Northeast Brazilian city. Layers, back to
front: far buildings (`cidade-longe`, windows `janela`, 90s loop), near houses,
coconut palms and power poles with sagging wires (`cidade-perto`, `prata-forte`
at 55%, 22s loop), road (`estrada`, 3px `prata` top edge, dashed `faixa` lanes),
truck (`bau` box that stays light in both themes so the painted logo reads,
`cabine`, `vidro`, LED strips and circuit traces in `energia`). In dark mode the
windows look lit and the headlight casts an `energia-halo` beam.

Flat shapes only: no outlines, textures, photos, people or mascots. The scene is
decorative (`aria-hidden` / `accessibilityElementsHidden`), sits behind the
form, and offers a visible pause control. The reference implementation is the
login design (`DistriLux — Login`, `Main.dc.html`) in the team's Design artifact.

## Motion signature — logo ignition

Runs once on brand screens, 4.4s, never inside product screens:

| Time     | Step                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------ |
| 0–0.4s   | Wordmark fades in, all `prata`                                                                                     |
| 0.6–1.6s | A white shine sweeps across the letters (clipped to them)                                                          |
| 1.8–2.5s | "LUX" flickers twice like a lamp and holds in `azul` with glow                                                     |
| 2.4–2.9s | "DISTRI" turns from `prata` to `ink`                                                                               |
| 2.9–3.6s | Wordmark shifts right 39 units; the D scales 0.6 → 1.06 → 1 with halo; speed lines slide in 26 units from the left |
| 3.5–4.2s | Tagline rises 4 units and settles                                                                                  |

The resting state is the final state: with reduced motion, render it directly.
The energy pulse (a soft `energia` dot running along a baseline every 4s) is
the only ambient loop, and only on brand screens.

## Voice

Speaks like the salesperson who solves it, not like the system that failed.

| Context                     | Tone                         |
| --------------------------- | ---------------------------- |
| Order sent, status, catalog | Neutral and direct           |
| Credit blocked, send error  | Serious, no blame            |
| First access, empty list    | Welcoming, says how to start |
| Login, splash, presentation | Confident, still short       |

| Avoid                                         | Use                                                      |
| --------------------------------------------- | -------------------------------------------------------- |
| "Oops! Algo deu errado ao enviar seu pedido." | "Não foi possível enviar o pedido. Tente novamente."     |
| "Pedido realizado com sucesso!"               | "Pedido enviado. Nº 48213 no ERP."                       |
| "Cliente bloqueado."                          | "Bloqueado pelo financeiro: limite de crédito excedido." |
| "Energize seu negócio! ⚡"                    | "Materiais elétricos com entrega no Nordeste."           |

No exclamation marks, no emoji, never promise what only finance decides.
