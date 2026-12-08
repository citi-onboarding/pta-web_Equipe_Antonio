import { addDays, formatCivilDate } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";

/**
 * `30/11 a 06/12` for the week that starts on `start`; both years appear when
 * the week crosses New Year (`28/12/2026 a 03/01/2027`).
 */
export function weekRangeLabel(start: CivilDate): string {
  const end = addDays(start, 6);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const format = (date: CivilDate) =>
    sameYear ? formatCivilDate(date).slice(0, 5) : formatCivilDate(date);
  return `${format(start)} a ${format(end)}`;
}

const compactReais = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  // Explicit: Node 22's ICU keeps the currency's fraction digits otherwise
  // (`R$ 11,0 mil`).
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** A short amount over a bar, such as `R$ 11 mil` or `R$ 1,2 mi`. */
export function formatCompactCents(cents: number): string {
  return compactReais.format(cents / 100);
}

/** `1 cliente` or `3 clientes`. */
export function customerCount(count: number): string {
  return count === 1 ? "1 cliente" : `${count} clientes`;
}
