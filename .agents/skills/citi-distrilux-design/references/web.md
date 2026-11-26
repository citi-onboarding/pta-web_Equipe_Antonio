# Web — `pta-web` (React 19, Vite, Tailwind CSS 4)

Repository rules live in the web `AGENTS.md` ("Conventions", "Architecture &
Testability", "Verification"). Cite them; do not restate them. Brand pieces
that are domain-independent (tokens, `Logo`, `Button`, `Field`, `StatusChip`)
belong in `src/shared`; screens belong in their feature.

## 1. Token migration (first change, once)

Goal: every color in components comes from a DistriLux utility, theme switching
happens in CSS variables, and no component needs `dark:`.

`src/shared/styles/globals.css` target shape:

```css
@import "tailwindcss";

/* Values: assets/tokens.css of citi-distrilux-design. Light on :root,
   dark under the media query and again under [data-theme="dark"]. */
:root {
  --surface: #ffffff;
  --surface-alt: #eef1f5;
  --surface-raised: #f7f9fb;
  --ink: #0b1220;
  --ink-muted: #4b5563;
  --line: #cdd4dd;
  --line-forte: #6b7583;
  --azul: #0a4fd6;
  --azul-hover: #083fad;
  --on-azul: #ffffff;
  --energia: #2f86ff;
  --energia-halo: rgb(47 134 255 / 0.3);
  --prata: #a7b0bc;
  --prata-forte: #6b7583;
  --ok: #13683f;
  --ok-bg: #e1f3e8;
  --warn: #7a5300;
  --warn-bg: #fbefcf;
  --bad: #a3202a;
  --bad-bg: #fbe1e3;
  /* Brand constants: the same in both themes, so they stay on :root only. */
  --palco: #050807;
  --citi: #1fd17a;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    /* dark values; line-forte keeps its light value */
    --line-forte: #6b7583;
    color-scheme: dark;
  }
}
:root[data-theme="dark"] {
  /* same dark values */
  --line-forte: #6b7583;
  color-scheme: dark;
}

@theme inline {
  --color-surface: var(--surface);
  --color-surface-alt: var(--surface-alt);
  --color-surface-raised: var(--surface-raised);
  --color-ink: var(--ink);
  --color-ink-muted: var(--ink-muted);
  --color-line: var(--line);
  --color-line-forte: var(--line-forte);
  --color-azul: var(--azul);
  --color-azul-hover: var(--azul-hover);
  --color-on-azul: var(--on-azul);
  --color-energia: var(--energia);
  --color-prata: var(--prata);
  --color-prata-forte: var(--prata-forte);
  --color-ok: var(--ok);
  --color-ok-bg: var(--ok-bg);
  --color-warn: var(--warn);
  --color-warn-bg: var(--warn-bg);
  --color-bad: var(--bad);
  --color-bad-bg: var(--bad-bg);
  --color-palco: var(--palco);
  --color-citi: var(--citi);

  --font-display: "Saira", "Arial Narrow", system-ui, sans-serif;
  --font-sans: "Barlow", system-ui, sans-serif;

  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --shadow-raised:
    0 1px 2px rgb(11 18 32 / 0.06), 0 8px 24px rgb(11 18 32 / 0.08);
}

body {
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
}
:focus-visible {
  outline: 2px solid var(--azul);
  outline-offset: 2px;
}
```

Tailwind 4 reads a CSS variable in an arbitrary value as `utility-(--name)`. The
Tailwind 3 form `utility-[--name]` compiles to invalid CSS.

To keep the default Tailwind palette out of components, also add
`--color-*: initial;` at the top of `@theme inline` (then re-add `white`,
`black`, `transparent`, `current` only if a case needs them). A port of
mobile's `test/literal-colors.ts` guards the same rule in tests.

Fonts: self-host with `@fontsource/saira` (500, 600, 700, 800) and
`@fontsource/barlow` (400, 500, 600), imported in `src/main.tsx` next to
`globals.css`. Self-hosting avoids a third-party request and a CSP exception.
Adding dependencies is a decision for the OpenSpec change; the Google Fonts
`<link>` is the fallback if the team rejects new packages.

`index.html`: `lang="pt-BR"`, the favicon from `assets/distrilux-favicon.svg`
copied to `public/favicon.svg`, and `<meta name="theme-color">` for both
schemes (`#FFFFFF` light, `#06080C` dark). `VITE_APP_NAME` should be
`DistriLux`.

Theme override: a small hook in `src/shared` sets `data-theme` on
`document.documentElement` and persists the choice in `localStorage` inside
`try/catch`. No choice means "follow the system".

## 2. Components (in `src/shared/ui/`)

Class strings below are the contract; adapt structure to the repo's patterns.

**Button** — variants `primary` (one per screen) and `secondary`; size `md`
(48px) and `sm` (36px).

```tsx
const base =
  "inline-flex items-center justify-center gap-2 rounded-md border font-display font-bold " +
  "transition-[background-color,border-color,scale] duration-200 ease-out active:scale-96 " +
  "disabled:pointer-events-none disabled:opacity-50";
const size = { md: "h-12 px-[22px] text-base", sm: "h-9 px-3.5 text-sm" };
const variant = {
  primary:
    "border-azul bg-azul text-on-azul hover:border-azul-hover hover:bg-azul-hover",
  secondary:
    "border-line bg-transparent text-ink hover:border-prata hover:bg-surface-alt",
};
```

**Field** — label above, always visible (Saira 600 13px `text-ink-muted`),
input `h-12 rounded-md border border-line-forte bg-surface px-3.5 text-base text-ink
hover:border-ink-muted focus:border-azul focus:outline-none
focus-visible:outline-2 focus-visible:outline-offset-2
focus-visible:outline-azul`. The resting border is `line-forte` (3:1, WCAG
1.4.11); `line` is decorative and never outlines a field. Error text in
`text-bad`, linked with `aria-describedby`.

**Card** — `rounded-lg border border-line bg-surface-raised p-6`. No shadow.

**StatusChip** — `inline-flex h-[26px] items-center gap-1.5 rounded-full px-2.5
font-display text-[13px] font-semibold` plus `bg-ok-bg text-ok` /
`bg-warn-bg text-warn` / `bg-bad-bg text-bad`. Icon (14px, `currentColor`) and
label are both required props.

**Eyebrow** — `font-display text-[13px] font-semibold uppercase tracking-[0.14em] text-azul`.

**Values** — `tabular-nums font-semibold` on every money, CNPJ, code and quantity.

## 3. Logo

Build `Logo` in `src/shared/ui/logo.tsx` from `assets/logo-paths.json` (copy
the JSON into `src/shared/assets/brand/`). Each part gets a token utility, so
the logo follows the theme without separate files:

```tsx
<svg
  viewBox="0 0 291 64"
  role="img"
  aria-label="DistriLux, materiais elétricos"
>
  <g className="fill-prata-forte">{lines}</g>
  <path className="fill-azul" fillRule="evenodd" d={parts.simbolo.d} />
  <path className="fill-ink" d={parts.distri.d} />
  <path className="fill-azul" d={parts.lux.d} />
  {withTagline && <path className="fill-prata-forte" d={parts.tagline.d} />}
</svg>
```

Props: `variant: "full" | "no-tagline" | "symbol"`, `decorative?: boolean`
(sets `aria-hidden` and drops the label). A `CitiLogo` follows the same
pattern with `fill-citi` only inside the co-brand.

## 4. Login and brand screens

The login is the one place the brand performs. Build the scene as a decorative
layer behind the form (`aria-hidden="true"`), with the pause/play segmented
control, the ignition keyframes from `references/brand.md`, and both guarded by
`@media (prefers-reduced-motion: no-preference)`. The reference markup and CSS
are in the `DistriLux — Login` design (`Main.dc.html`); port its classes to the
token utilities above rather than copying hex values.

## 5. Verify

Use the gates the web `AGENTS.md` lists under "Verification". For visual work
add: a Playwright + axe pass on the changed route in both color schemes
(`page.emulateMedia({ colorScheme })`), and a screenshot of each theme in the
report. If no browser ran, mark both themes `Não verificado`.
