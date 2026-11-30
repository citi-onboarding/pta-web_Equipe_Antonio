const reais = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

/** Typographic minus sign, shared by negative money and signed changes. */
export const MINUS_SIGN = "−";

/**
 * Formats whole cents as Brazilian reais (`R$ 1.234,56`). Negative amounts
 * start with the typographic minus sign so they read like signed changes.
 */
export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError("Money amounts must be whole cents.");
  }
  const formatted = reais.format(Math.abs(cents) / 100);
  return cents < 0 ? `${MINUS_SIGN}${formatted}` : formatted;
}
