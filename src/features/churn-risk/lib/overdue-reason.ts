import { daysBetween } from "@/shared/lib/civil-date";

/** Median gap, in days, between distinct purchase days; null with fewer than 3 purchases. */
export function usualPurchaseInterval(
  purchaseDays: readonly string[],
  today: string,
): number | null {
  const days = [...new Set(purchaseDays)]
    .filter((day) => day <= today)
    .sort((a, b) => a.localeCompare(b));
  if (days.length < 3) return null;
  const gaps = days
    .slice(1)
    .map((day, index) => daysBetween(days[index], day))
    .sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  const median =
    gaps.length % 2 === 1 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
  return Math.max(1, Math.round(median));
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const reais = (value: number) => `R$ ${value.toLocaleString("pt-BR")}`;

export type OverdueReason = {
  headline: string;
  details: string[];
};

/** Weekly revenue (12-month revenue / 52), rounded to hundreds of reais; null under R$ 100. */
export function weeklyRevenueAtStake(revenue12mCents: number): number | null {
  const weekly = Math.round(revenue12mCents / 52 / 10000) * 100;
  return weekly >= 100 ? weekly : null;
}

/**
 * A headline and up to two supporting lines that state, from derived numbers
 * only, what the delay means for this customer.
 */
export function buildOverdueReason({
  daysSince,
  intervalDays,
  revenue12mCents,
  band,
  lastPurchaseLabel,
}: {
  daysSince: number | null;
  intervalDays: number | null;
  revenue12mCents: number;
  band: "high" | "medium";
  lastPurchaseLabel: string | null;
}): OverdueReason {
  const high = band === "high";
  const revenue =
    revenue12mCents > 0 ? reais(Math.round(revenue12mCents / 100)) : null;
  const weekly = weeklyRevenueAtStake(revenue12mCents);
  const rhythm =
    daysSince !== null &&
    intervalDays !== null &&
    intervalDays >= 1 &&
    daysSince >= intervalDays
      ? Math.floor(daysSince / intervalDays)
      : null;

  let headline: string;
  if (daysSince === null) headline = "Sem nenhuma compra registrada";
  else if (daysSince === 0)
    headline = "Comprou hoje, mas o risco segue sinalizado";
  else if (rhythm !== null)
    headline = `Há ${plural(daysSince, "dia", "dias")} sem pedir — ${plural(rhythm, "ciclo", "ciclos")} de atraso`;
  else headline = `Há ${plural(daysSince, "dia", "dias")} sem pedir`;

  const details: string[] = [];
  if (rhythm !== null && intervalDays !== null) {
    const every = plural(intervalDays, "dia", "dias");
    if (revenue)
      details.push(
        high
          ? `Costumava comprar a cada ${every} e deixou de comprar quando faturava ${revenue} em 12 meses.`
          : `Costuma comprar a cada ${every}, mas o ritmo falhou: são ${revenue} faturados em 12 meses.`,
      );
    else
      details.push(`Costumava comprar a cada ${every} e o ritmo foi quebrado.`);
  } else {
    const parts: string[] = [];
    if (intervalDays !== null)
      parts.push(
        `Costuma comprar a cada ${plural(intervalDays, "dia", "dias")}, ainda dentro do ritmo`,
      );
    if (lastPurchaseLabel) parts.push(`última compra em ${lastPurchaseLabel}`);
    if (revenue) parts.push(`${revenue} faturados em 12 meses`);
    if (parts.length > 0) {
      const text = parts.join("; ");
      details.push(`${text.charAt(0).toUpperCase()}${text.slice(1)}.`);
    }
  }
  if (weekly !== null)
    details.push(
      high
        ? `Cada semana parada custa cerca de ${reais(weekly)} em vendas que não voltam.`
        : `Ainda há tempo: cada semana sem pedido põe em jogo cerca de ${reais(weekly)}.`,
    );
  else
    details.push(
      high
        ? "Quanto mais o silêncio dura, menor a chance de esse cliente voltar."
        : "Um contato agora ainda evita que o silêncio vire perda.",
    );
  return { headline, details };
}
