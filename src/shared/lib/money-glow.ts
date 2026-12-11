import type { CSSProperties } from "react";

const tones = {
  blue: "76 141 255",
  red: "255 107 107",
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
  const opacity = (0.15 + share * 0.6).toFixed(2);
  return { textShadow: `0 0 ${blur}px rgb(${tones[tone]} / ${opacity})` };
}
