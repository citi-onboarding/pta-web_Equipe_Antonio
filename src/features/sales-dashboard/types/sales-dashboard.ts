import { z } from "zod";

/**
 * Response schemas of the S1-16 routes (pta-back `sales-dashboard.schemas.ts`,
 * branch feat/s1-16-painel-comercial at fd8af94). Compare with the integrated
 * openapi.json before switching VITE_SALES_DASHBOARD_SOURCE to `api`.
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

export type WeeklyRevenue = z.infer<typeof weeklyRevenueSchema>;
export type OverdueCustomers = z.infer<typeof overdueCustomersSchema>;
export type OverdueCustomer = OverdueCustomers["customers"][number];
