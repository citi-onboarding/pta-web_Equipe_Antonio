import {
  addDays,
  lastClosedWeekStart,
  todayInRecife,
} from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";

import type {
  MonthDetail,
  MonthlyRevenue,
  OverdueCustomers,
  WeeklyRevenue,
} from "../types/sales-dashboard";
import {
  MONTHLY_REVENUE_START_YEAR,
  monthOffsetFromSeriesStart,
} from "./monthly-revenue-calendar";
import { MonthNotCoveredError, WeekNotCoveredError } from "./week-coverage";

/*
 * Sample data shown while VITE_SALES_DASHBOARD_SOURCE is `example`. Every
 * name and code is invented: no DistriLux customer, seller, or ERP code.
 */
const sellers = ["Lívia Prado", "Otávio Ramos", "Sofia Cardoso"] as const;
const states = ["PE", "PB", "RN", "AL"] as const;

/** Deterministic cents for one seller and state in the week of `weekStart`. */
function cellCents(weekStart: CivilDate, seller: number, state: number) {
  const seed = Number(weekStart.replaceAll("-", ""));
  return 300_000 + ((seed * 13 + seller * 7 + state * 3) % 10) * 187_525;
}

function byDescendingTotal<T extends { totalCents: number }>(
  name: (row: T) => string,
) {
  return (a: T, b: T) =>
    b.totalCents - a.totalCents || name(a).localeCompare(name(b), "pt-BR");
}

function sumCells(
  weekStart: CivilDate,
  include: (seller: number, state: number) => boolean,
) {
  let total = 0;
  sellers.forEach((_, seller) =>
    states.forEach((__, state) => {
      if (include(seller, state)) total += cellCents(weekStart, seller, state);
    }),
  );
  return total;
}

/**
 * Weeks the sample covers: the last closed week and the thirteen before it,
 * so that the thirteen bars of the chart and their band are all sample data.
 */
const EXAMPLE_COVERED_WEEKS = 14;

/** Sample weekly revenue in the shape of `GET .../weekly-revenue`. */
export function getExampleWeeklyRevenue(
  weekStart?: CivilDate,
  now = Date.now(),
): Promise<WeeklyRevenue> {
  const lastClosed = lastClosedWeekStart(now);
  const firstCovered = addDays(lastClosed, -7 * (EXAMPLE_COVERED_WEEKS - 1));
  const start = weekStart ?? lastClosed;
  // Like the API's not_covered refusal: no sample data before the first week.
  if (start < firstCovered)
    return Promise.reject(new WeekNotCoveredError(start));

  const previous = addDays(start, -7);
  // The week before the first covered one has no sample revenue.
  const weekSum = (
    week: CivilDate,
    include: (seller: number, state: number) => boolean,
  ) => (week < firstCovered ? 0 : sumCells(week, include));
  const bySeller = sellers
    .map((seller, index) => ({
      seller,
      totalCents: weekSum(start, (s) => s === index),
      previousTotalCents: weekSum(previous, (s) => s === index),
    }))
    .sort(byDescendingTotal((row) => row.seller));
  const byState = states
    .map((state, index) => ({
      state,
      totalCents: weekSum(start, (_, u) => u === index),
      previousTotalCents: weekSum(previous, (_, u) => u === index),
    }))
    .sort(byDescendingTotal((row) => row.state));

  return Promise.resolve({
    week: { start, end: addDays(start, 6) },
    previousWeek: { start: previous, end: addDays(start, -1) },
    totalCents: weekSum(start, () => true),
    previousTotalCents: weekSum(previous, () => true),
    bySeller,
    byState,
  });
}

const LAST_MONTH_WITH_CATEGORIES = "2026-09";

function exampleMonthAt(offset: number) {
  const year = MONTHLY_REVENUE_START_YEAR + Math.floor(offset / 12);
  const month = String((offset % 12) + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function exampleMonthCents(offset: number) {
  return 18_000_000 + ((offset * 17) % 31) * 415_000;
}

export function getExampleMonthlyRevenue(now: number): Promise<MonthlyRevenue> {
  const currentMonth = todayInRecife(now).slice(0, 7);
  const months = Array.from(
    { length: monthOffsetFromSeriesStart(currentMonth) + 1 },
    (_, index) => ({
      month: exampleMonthAt(index),
      totalCents: exampleMonthCents(index),
      previousYearCents: index < 12 ? null : exampleMonthCents(index - 12),
    }),
  );

  return Promise.resolve({
    currentMonth,
    currentMonthPartial: true,
    coverageStart: `${MONTHLY_REVENUE_START_YEAR}-01-01`,
    historyPending: 12,
    months,
  });
}

export function getExampleMonthDetail(
  month: string,
  now: number,
): Promise<MonthDetail> {
  const currentMonth = todayInRecife(now).slice(0, 7);
  const offset = monthOffsetFromSeriesStart(month);
  if (offset < 0 || month > currentMonth || exampleMonthAt(offset) !== month) {
    return Promise.reject(new MonthNotCoveredError(month));
  }

  const totalCents = exampleMonthCents(offset);
  const firstSeller = Math.floor(totalCents * 0.45);
  const secondSeller = Math.floor(totalCents * 0.32);
  const cables = Math.floor(totalCents * 0.5);
  const breakers = Math.floor(totalCents * 0.3);

  return Promise.resolve({
    month,
    totalCents,
    bySeller: [
      { seller: sellers[0], totalCents: firstSeller },
      { seller: sellers[1], totalCents: secondSeller },
      {
        seller: sellers[2],
        totalCents: totalCents - firstSeller - secondSeller,
      },
    ],
    byCategory:
      month > LAST_MONTH_WITH_CATEGORIES
        ? null
        : [
            { category: "Cabos", totalCents: cables },
            { category: "Disjuntores", totalCents: breakers },
            {
              category: "Iluminação",
              totalCents: totalCents - cables - breakers,
            },
          ],
  });
}

const overdueSamples = [
  {
    customerCode: "EX-001",
    companyName: "Elétrica Exemplo Ltda",
    seller: "Lívia Prado",
    state: "PE",
    receivables: [
      { number: 101, amountCents: 450_000, daysOverdue: 37 },
      { number: 102, amountCents: 125_050, daysOverdue: 7 },
    ],
  },
  {
    customerCode: "EX-002",
    companyName: "Construtora Modelo S.A.",
    seller: "Otávio Ramos",
    state: "PB",
    receivables: [{ number: 201, amountCents: 1_230_000, daysOverdue: 21 }],
  },
  {
    customerCode: "EX-003",
    companyName: "Materiais Fictícios ME",
    seller: "Lívia Prado",
    state: "RN",
    receivables: [{ number: 301, amountCents: 87_990, daysOverdue: 9 }],
  },
];

/** The fictitious seller whose portfolio the seller page shows. */
export const EXAMPLE_OWN_SELLER = "Lívia Prado";

/**
 * Sample overdue list in the shape of `GET .../overdue-customers`: every
 * portfolio, or with `own` only {@link EXAMPLE_OWN_SELLER}'s, as the API does
 * for a seller (RN-08).
 */
export function getExampleOverdueCustomers(
  now = Date.now(),
  portfolio: "all" | "own" = "all",
): Promise<OverdueCustomers> {
  const asOf = todayInRecife(now);
  const samples =
    portfolio === "own"
      ? overdueSamples.filter(({ seller }) => seller === EXAMPLE_OWN_SELLER)
      : overdueSamples;
  return Promise.resolve({
    asOf,
    customers: samples.map(({ receivables, ...customer }) => ({
      ...customer,
      overdueCents: receivables.reduce((sum, r) => sum + r.amountCents, 0),
      maxDaysOverdue: Math.max(...receivables.map((r) => r.daysOverdue)),
      receivables: receivables.map((receivable) => ({
        ...receivable,
        dueOn: addDays(asOf, -receivable.daysOverdue),
      })),
    })),
  });
}
