const reais = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const reaisWithoutSymbol = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** The largest amount the API stores: a signed 32-bit integer of cents. */
const MAX_CENTS = 2_147_483_647;

// Whole reais with dots between groups of three, or plain digits, then up to
// two decimals after a comma. A dot is never a decimal separator.
const REAIS_PATTERN = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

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

/**
 * Reads an amount typed in reais (`35000`, `35.000,00`, `R$ 1.234,5`) as
 * whole cents. Returns `null` for anything else: negatives, a dot used as a
 * decimal separator, more than two decimals, or more than the API stores.
 */
export function parseReaisToCents(text: string): number | null {
  const amount = text.trim().replace(/^R\$\s*/, "");
  const match = REAIS_PATTERN.exec(amount);
  if (!match) {
    return null;
  }
  const whole = Number(match[1].replaceAll(".", ""));
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const cents = whole * 100 + fraction;
  return cents <= MAX_CENTS ? cents : null;
}

/** Writes whole cents as reais for a form field (`30.000,00`), without R$. */
export function formatCentsForInput(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError("Money amounts must be whole cents.");
  }
  return reaisWithoutSymbol.format(cents / 100);
}
