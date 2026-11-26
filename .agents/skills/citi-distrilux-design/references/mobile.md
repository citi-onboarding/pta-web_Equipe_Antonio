# Mobile — `pta-mobile` (Expo, React Native, NativeWind 4)

Repository rules live in the mobile `AGENTS.md`, "Architecture rules (R1–R7)".
R6 is the one this skill touches most: colors, fonts and radii come from
`src/styles/tokens.json`. Mobile gets `test/literal-colors.ts` with S1-03 to
guard it. Cite the rule; do not restate it.

## 1. Token migration (first change, once)

Today `tokens.json` holds the pre-v2 palette (`brand #4684C0`, light only) and
Barlow. The migration keeps the file as the single source and adds the dark
theme.

Target shape of `src/styles/tokens.json` (values from `references/tokens.md`):

```json
{
  "colors": {
    "light": {
      "surface": "#FFFFFF",
      "surfaceAlt": "#EEF1F5",
      "surfaceRaised": "#F7F9FB",
      "ink": "#0B1220",
      "inkMuted": "#4B5563",
      "line": "#CDD4DD",
      "lineForte": "#6B7583",
      "azul": "#0A4FD6",
      "azulHover": "#083FAD",
      "onAzul": "#FFFFFF",
      "energia": "#2F86FF",
      "prata": "#A7B0BC",
      "prataForte": "#6B7583",
      "ok": "#13683F",
      "okBg": "#E1F3E8",
      "warn": "#7A5300",
      "warnBg": "#FBEFCF",
      "bad": "#A3202A",
      "badBg": "#FBE1E3"
    },
    "dark": { "...": "same keys, dark values" },
    "brand": { "marcaAzul": "#0A4FD6", "palco": "#050807", "citi": "#1FD17A" }
  },
  "fontFamily": { "...": "see below" },
  "radius": { "sm": "6px", "md": "10px", "lg": "16px", "full": "9999px" }
}
```

How NativeWind consumes it. The hex values live only in `tokens.json` (R6): the
Tailwind config and the theme module both read the file, and nothing else
retypes a color. Components then use `bg-surface`, `text-ink`, `bg-azul` with no
`dark:` prefix.

1. `tailwind.config.js` points every theme color at a CSS variable named after
   its `tokens.json` key in kebab-case. Both names are generated from the keys,
   never typed. The `brand` constants do not change with the theme, so they pass
   through as plain values.

   ```js
   const tokens = require("./src/styles/tokens.json");

   const kebab = (key) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
   const themeColors = Object.fromEntries(
     Object.keys(tokens.colors.light).map((key) => [
       kebab(key),
       `var(--${kebab(key)})`,
     ]),
   );
   const brandColors = Object.fromEntries(
     Object.entries(tokens.colors.brand).map(([key, value]) => [
       kebab(key),
       value,
     ]),
   );
   // theme.extend.colors: { ...themeColors, ...brandColors }
   ```

   A plain `var(--x)` color works for `bg-azul`, but Tailwind 3 emits nothing for
   an opacity modifier such as `bg-azul/50`. The DistriLux tokens do not use
   one; a color that needs it takes the channel form
   `rgb(var(--azul-ch) / <alpha-value>)` from the NativeWind themes guide.

2. A theme module builds the variable sets **once, at module level**:

   ```ts
   // src/styles/theme.ts
   import { vars } from "nativewind";

   import tokens from "./tokens.json";

   const kebab = (key: string) =>
     key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
   const toCssVars = (colors: Record<string, string>) =>
     Object.fromEntries(
       Object.entries(colors).map(([key, value]) => [`--${kebab(key)}`, value]),
     );

   export const themeVars = {
     light: vars(toCssVars(tokens.colors.light)),
     dark: vars(toCssVars(tokens.colors.dark)),
   };
   ```

3. The root provider puts the chosen set on a root `View`. `useColorScheme()`
   comes from `nativewind` and returns `colorScheme: "light" | "dark"`; a
   `scheme` prop forces a theme.

   ```tsx
   // src/providers/theme-provider.tsx
   import { useColorScheme } from "nativewind";
   import type { ReactNode } from "react";
   import { View } from "react-native";

   import { themeVars } from "@/styles/theme";

   export function ThemeProvider({
     scheme,
     children,
   }: {
     scheme?: "light" | "dark";
     children: ReactNode;
   }) {
     const { colorScheme } = useColorScheme();
     return (
       <View
         testID="theme-root"
         className="flex-1"
         style={themeVars[scheme ?? colorScheme]}
       >
         {children}
       </View>
     );
   }
   ```

> **Never call `vars()` inside a component or a hook** (`style={vars({ … })}`).
> Every render builds a new object. NativeWind compares the `style` by identity,
> reads the new object as a changed theme and rebuilds the variable context of
> the whole subtree, which renders again and enters a loop. This was seen in
> Expo Go during the exploration of 25 Nov. The NativeWind docs show `vars()` at
> module level but do not warn about this, so the rule is ours to keep.

`tokens.ts` keeps exporting raw values for native APIs; expose a `useTokens()`
hook that picks `light` or `dark` from `useColorScheme()` for places like
`SystemUI.setBackgroundColorAsync`, `react-native-svg` fills and the status bar.

Existing keys in use (`brand`, `brand.dark`, `background`, `ink.inverse`,
`success`, `warning`, `danger`, `risk.*`) must be renamed in the same change,
with the screens that use them. Mapping: `brand → azul`, `brand.dark →
azulHover`, `background → surfaceAlt`, `ink.inverse → onAzul`,
`success → ok`, `warning.* / risk.medium.* → warn / warnBg`,
`danger / risk.high.* → bad / badBg`. The `no-literal-colors` tests keep
passing unchanged; update the screen tests that assert class names.

This is a breaking change to a shared contract: plan it as its own OpenSpec
change, and evaluate an ADR through `citi-close-change`.

## 2. Fonts

Barlow is installed (`@expo-google-fonts/barlow`). Add
`@expo-google-fonts/saira` (500, 600, 700, 800) and load both in
`src/providers/app-providers.tsx`, keeping the splash screen until they load.

```json
"fontFamily": {
  "sans": ["Barlow_400Regular"], "medium": ["Barlow_500Medium"],
  "semibold": ["Barlow_600SemiBold"],
  "display": ["Saira_700Bold"], "display-semibold": ["Saira_600SemiBold"],
  "display-extrabold": ["Saira_800ExtraBold"]
}
```

React Native does not synthesize weights from one family name: each weight is
its own family, so pick the family (`font-display-extrabold`), never
`font-bold` on `font-display`. Tabular numbers: `style={{ fontVariant:
["tabular-nums"] }}` on every money, CNPJ, code and quantity.

## 3. Components (`src/shared/components/`)

**Button** (exists) — map variants to the brand:

| Variant     | Container                                                 | Label                       |
| ----------- | --------------------------------------------------------- | --------------------------- |
| `primary`   | `bg-azul active:bg-azul-hover`                            | `text-on-azul font-display` |
| `secondary` | `bg-transparent border border-line active:bg-surface-alt` | `text-ink font-display`     |
| `ghost`     | `bg-transparent`                                          | `text-azul font-display`    |

Keep `min-h-12 rounded-md px-5`. Press feedback: scale to 0.96 over 150ms with
Reanimated (installed), skipped when `AccessibilityInfo.isReduceMotionEnabled()`
is true and when the button is disabled.

**StatusChip** — `flex-row items-center gap-1.5 h-[26px] px-2.5 rounded-full`
with `bg-ok-bg` / `bg-warn-bg` / `bg-bad-bg`; icon and label text in `ok` /
`warn` / `bad`. Replaces `risk-band-badge` styling. Label always present;
`accessibilityLabel` reads the label, not the color.

**Card** — `rounded-lg border border-line bg-surface-raised p-6`. Native
shadows only for floating sheets and menus.

**Text field** — the resting border is `border-line-forte` (3:1, WCAG 1.4.11),
never `border-line`, which is decorative (1.5:1).

## 4. Logo

`react-native-svg` is installed. Build `Logo` in `src/shared/components/` from
`assets/logo-paths.json` (copy it to `src/styles/brand/` or `assets/brand/`).
Fills come from `useTokens()`, never literals:

```tsx
const t = useTokens();
<Svg
  viewBox="0 0 291 64"
  accessibilityRole="image"
  accessibilityLabel="DistriLux"
>
  <G fill={t.prataForte}>
    {lines.map(([x, y, w, h, r]) => (
      <Rect key={y} x={x} y={y} width={w} height={h} rx={r} />
    ))}
  </G>
  <Path d={parts.simbolo.d} fill={t.azul} fillRule="evenodd" />
  <Path d={parts.distri.d} fill={t.ink} />
  <Path d={parts.lux.d} fill={t.azul} />
  {withTagline ? <Path d={parts.tagline.d} fill={t.prataForte} /> : null}
</Svg>;
```

App icon and splash: export PNGs from `assets/distrilux-app-icon.svg` (1024px
icon, adaptive icon foreground with the white D, background `marcaAzul`) and set
them in `app.json`. Splash background: `palco` in dark, `surface` in light.

## 5. Verify

Use the gates in the mobile `package.json` `verify` script. For visual work add
a render test per theme (mock `useColorScheme`), assert that `StatusChip`
exposes its text label, and run the screen on a device or simulator in both
schemes. Anything not seen on a device is `Não verificado` in the report.

Guard the module-level rule with a test: render the provider twice with the same
theme and assert that the applied `style` is the same object. `vars()` returns
an object that looks empty (`{}`; the values sit in opaque metadata), so
`toEqual` cannot tell one theme from another or a cached object from a fresh
one. Identity is the only thing to assert.

```tsx
it("applies the same style object on every render of a theme", async () => {
  const view = await renderWithProviders(
    <ThemeProvider scheme="dark">
      <Text>x</Text>
    </ThemeProvider>,
  );
  const first = screen.getByTestId("theme-root").props.style;

  await view.rerender(
    <ThemeProvider scheme="dark">
      <Text>x</Text>
    </ThemeProvider>,
  );

  expect(screen.getByTestId("theme-root").props.style).toBe(first);
});
```
