import { z } from "zod";

import {
  MONTHLY_REVENUE_START_YEAR,
  monthOffsetFromSeriesStart,
} from "../lib/monthly-revenue-calendar";

/**
 * Response schemas of the S1-16 routes (pta-back `sales-dashboard.schemas.ts`).
 * Checked against `openapi.json` on back `develop` at 361680f, the S1-16
 * squash, on 2026-11-29: same fields, types, and required lists.
 * The monthly schemas (S2-28) have their own note below.
 */
const civilDateSchema = z.iso.date();
const centsSchema = z.number().int();

const businessWeekSchema = z.object({
  start: civilDateSchema,
  end: civilDateSchema,
});

export const weeklyRevenueSchema = z.object({
  week: businessWeekSchema,
  previousWeek: businessWeekSchema,
  totalCents: centsSchema,
  previousTotalCents: centsSchema,
  bySeller: z.array(
    z.object({
      seller: z.string(),
      totalCents: centsSchema,
      previousTotalCents: centsSchema,
    }),
  ),
  byState: z.array(
    z.object({
      state: z.string(),
      totalCents: centsSchema,
      previousTotalCents: centsSchema,
    }),
  ),
  /** Revenue crossed by seller and state; older servers leave it out. */
  bySellerAndState: z
    .array(
      z.object({
        seller: z.string(),
        state: z.string(),
        totalCents: centsSchema,
        previousTotalCents: centsSchema,
      }),
    )
    .optional(),
});

export const overdueCustomersSchema = z.object({
  asOf: civilDateSchema,
  customers: z.array(
    z.object({
      customerCode: z.string(),
      companyName: z.string(),
      seller: z.string(),
      state: z.string(),
      overdueCents: centsSchema,
      maxDaysOverdue: z.number().int(),
      receivables: z.array(
        z.object({
          number: z.number().int(),
          amountCents: centsSchema,
          dueOn: civilDateSchema,
          daysOverdue: z.number().int(),
        }),
      ),
    }),
  ),
});

/**
 * Response schemas of the S2-28 routes, checked against back `main` at 3fc2ac4.
 * The series is stricter than the back on purpose: it also rejects missing
 * months and amounts that contradict each other.
 */
const yearMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const monthlyRevenueSchema = z
  .object({
    currentMonth: yearMonthSchema,
    currentMonthPartial: z.literal(true),
    coverageStart: civilDateSchema,
    historyPending: z.number().int().nonnegative().nullable(),
    months: z
      .array(
        z.object({
          month: yearMonthSchema,
          totalCents: centsSchema.nullable(),
          previousYearCents: centsSchema.nullable(),
        }),
      )
      .min(1),
  })
  .refine(
    ({ currentMonth, months }) =>
      months.at(-1)?.month === currentMonth &&
      months.every(
        ({ month }, index) => monthOffsetFromSeriesStart(month) === index,
      ),
    {
      path: ["months"],
      message: `Months must cover every month from ${MONTHLY_REVENUE_START_YEAR}-01 through currentMonth.`,
    },
  )
  .refine(
    ({ coverageStart, months }) => {
      const firstCoveredMonth = coverageStart.slice(0, 7);
      return (
        monthOffsetFromSeriesStart(firstCoveredMonth) >= 0 &&
        months.every(
          ({ month, totalCents }) =>
            (totalCents !== null) === month >= firstCoveredMonth,
        )
      );
    },
    {
      path: ["coverageStart"],
      message: "Monthly totals must match the declared coverage.",
    },
  )
  .refine(
    ({ months }) =>
      months.every(
        ({ previousYearCents }, index) =>
          previousYearCents === (months[index - 12]?.totalCents ?? null),
      ),
    {
      path: ["months"],
      message:
        "Prior-year amounts must match the corresponding monthly totals.",
    },
  );

export const monthDetailSchema = z.object({
  month: yearMonthSchema,
  totalCents: centsSchema,
  bySeller: z.array(z.object({ seller: z.string(), totalCents: centsSchema })),
  byCategory: z
    .array(z.object({ category: z.string(), totalCents: centsSchema }))
    .nullable(),
});

export type WeeklyRevenue = z.infer<typeof weeklyRevenueSchema>;
export type OverdueCustomers = z.infer<typeof overdueCustomersSchema>;
export type OverdueCustomer = OverdueCustomers["customers"][number];
export type MonthlyRevenue = z.infer<typeof monthlyRevenueSchema>;
export type MonthDetail = z.infer<typeof monthDetailSchema>;
