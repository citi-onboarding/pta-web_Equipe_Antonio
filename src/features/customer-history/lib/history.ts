import { addDays, daysBetween } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import type { CustomerTitle } from "@/features/customer-lookup/types/customer-lookup";

export type Purchase = { date: CivilDate; cents: number };
export type BoletoState = "onTime" | "late" | "overdue" | "open";
export type Boleto = {
  number: number;
  dueOn: CivilDate;
  cents: number;
  state: BoletoState;
};

export type CustomerHistory = {
  asOf: CivilDate;
  windowStart: CivilDate;
  purchases: Purchase[];
  boletos: Boleto[];
  lastPurchaseOn: CivilDate | null;
  daysSincePurchase: number | null;
  usualIntervalDays: number | null;
  overdueCents: number;
  overdueCount: number;
  oldestOverdueDays: number | null;
  paidRecent: { total: number; late: number };
  last90Cents: number;
  prev90Cents: number;
  openTitles: Boleto[];
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

function boletoState(title: CustomerTitle, asOf: CivilDate): BoletoState {
  if (title.paidOn) return title.paidOn > title.dueOn ? "late" : "onTime";
  return title.dueOn < asOf ? "overdue" : "open";
}

/**
 * Reads the purchases (one per issue day of a title) and the boletos (the
 * titles) of the record. Nothing is estimated: what the titles do not hold is
 * left out.
 */
export function buildHistory(
  titles: readonly CustomerTitle[],
  asOf: CivilDate,
  lastPurchaseHint: CivilDate | null = null,
): CustomerHistory {
  const windowStart = addDays(asOf, -365);
  const byDay = new Map<CivilDate, number>();
  for (const title of titles) {
    byDay.set(
      title.issuedOn,
      (byDay.get(title.issuedOn) ?? 0) + title.amountCents,
    );
  }
  const allPurchases = [...byDay]
    .map(([date, cents]) => ({ date, cents }))
    .filter(({ date }) => date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date));
  const purchases = allPurchases.filter(({ date }) => date >= windowStart);

  const all: Boleto[] = titles.map((title) => ({
    number: title.number,
    dueOn: title.dueOn,
    cents: title.amountCents,
    state: boletoState(title, asOf),
  }));
  const boletos = all
    .filter(({ dueOn }) => dueOn >= windowStart && dueOn <= asOf)
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  const openTitles = all
    .filter(({ state }) => state === "overdue" || state === "open")
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  const overdue = openTitles.filter(({ state }) => state === "overdue");

  const dates = allPurchases.map(({ date }) => date);
  const gaps = dates.slice(1).map((date, i) => daysBetween(dates[i], date));
  const fromTitles = dates.length > 0 ? dates[dates.length - 1] : null;
  const lastPurchaseOn =
    [fromTitles, lastPurchaseHint]
      .filter((date): date is CivilDate => date !== null)
      .sort()
      .pop() ?? null;

  const sixMonthsAgo = addDays(asOf, -180);
  const paid = titles.filter(
    (title) => title.paidOn && title.paidOn >= sixMonthsAgo,
  );
  const sum = (from: CivilDate, to: CivilDate) =>
    allPurchases
      .filter(({ date }) => date > from && date <= to)
      .reduce((total, { cents }) => total + cents, 0);

  return {
    asOf,
    windowStart,
    purchases,
    boletos,
    lastPurchaseOn,
    daysSincePurchase: lastPurchaseOn
      ? daysBetween(lastPurchaseOn, asOf)
      : null,
    usualIntervalDays: gaps.length >= 2 ? median(gaps) : null,
    overdueCents: overdue.reduce((total, { cents }) => total + cents, 0),
    overdueCount: overdue.length,
    oldestOverdueDays:
      overdue.length > 0 ? daysBetween(overdue[0].dueOn, asOf) : null,
    paidRecent: {
      total: paid.length,
      late: paid.filter(({ paidOn, dueOn }) => paidOn! > dueOn).length,
    },
    last90Cents: sum(addDays(asOf, -90), asOf),
    prev90Cents: sum(addDays(asOf, -180), addDays(asOf, -90)),
    openTitles,
  };
}
