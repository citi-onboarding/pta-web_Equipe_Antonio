import type { CSSProperties } from "react";

// Theme tokens (globals.css), the same in both themes.
const tones = {
  blue: "var(--brilho-dinheiro)",
  red: "var(--brilho-dinheiro-atraso)",
} as const;

/**
 * A soft glow for a money figure. `ratio` (0..1, the value against the largest
 * figure shown) and `strength` set how strong it is. It is only emphasis.
 */
export function moneyGlow(
  ratio: number,
  strength = 0.6,
  tone: keyof typeof tones = "blue",
): CSSProperties {
  const share = Math.min(1, Math.max(0, ratio)) * strength;
  if (share <= 0) return {};
  const blur = Math.round(4 + share * 12);
  const percent = Math.round(15 + share * 60);
  return {
    textShadow: `0 0 ${blur}px color-mix(in srgb, ${tones[tone]} ${percent}%, transparent)`,
  };
}
