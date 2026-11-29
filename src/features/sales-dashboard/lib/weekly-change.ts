import { formatCents, MINUS_SIGN } from "@/shared/lib/currency";

export type WeeklyChange = {
  /** Visible text, e.g. `▲ +14,5% · +R$ 23.300,00`. */
  text: string;
  /** Name for assistive technology; starts with Alta de, Queda de, or Sem variação. */
  accessibleLabel: string;
};

const percent = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * Tenths of a percent of `difference` over `base`, rounded half away from
 * zero on the absolute value. Integer arithmetic keeps exact halves such as
 * 0,25% from being lost to floating point.
 */
function absoluteTenthsOfPercent(difference: number, base: number): number {
  const numerator = BigInt(Math.abs(difference)) * 2000n + BigInt(base);
  return Number(numerator / (2n * BigInt(base)));
}

/** Compares a week's revenue with the previous week's, both in cents. */
export function describeWeeklyChange(
  totalCents: number,
  previousTotalCents: number,
): WeeklyChange {
  if (previousTotalCents === 0) {
    return {
      text: "sem faturamento na semana anterior",
      accessibleLabel: "Sem faturamento na semana anterior",
    };
  }

  const difference = totalCents - previousTotalCents;
  if (difference === 0) {
    return {
      text: "■ 0,0% · sem variação",
      accessibleLabel: "Sem variação em relação à semana anterior",
    };
  }

  const shownPercent = `${percent.format(
    absoluteTenthsOfPercent(difference, previousTotalCents) / 10,
  )}%`;
  const shownAmount = formatCents(Math.abs(difference));

  if (difference > 0) {
    return {
      text: `▲ +${shownPercent} · +${shownAmount}`,
      accessibleLabel: `Alta de ${shownPercent}, mais ${shownAmount} que a semana anterior`,
    };
  }
  return {
    text: `▼ ${MINUS_SIGN}${shownPercent} · ${MINUS_SIGN}${shownAmount}`,
    accessibleLabel: `Queda de ${shownPercent}, menos ${shownAmount} que a semana anterior`,
  };
}
