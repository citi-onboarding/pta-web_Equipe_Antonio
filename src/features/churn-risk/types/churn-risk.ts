import { z } from "zod";

const cents = z.number().int().nonnegative().refine(Number.isSafeInteger);
const count = z.number().int().nonnegative().refine(Number.isSafeInteger);
const civilDate = z.iso.date();

export const churnContactSchema = z.object({
  customerCode: z.string().min(1),
  contactedAt: z.iso.datetime(),
});

export const churnRiskListSchema = z.object({
  asOf: civilDate,
  source: z.enum(["model", "days_rule"]),
  scoredOn: civilDate,
  counts: z.object({ high: count, medium: count }),
  customers: z.array(
    z.object({
      customerCode: z.string().min(1),
      companyName: z.string().min(1),
      seller: z.string().min(1),
      segment: z.string(),
      band: z.enum(["high", "medium"]),
      mainReason: z.string().min(1),
      lastPurchaseOn: civilDate.nullable(),
      revenue12mCents: cents,
      contactedAt: z.iso.datetime().nullable(),
    }),
  ),
});

export type ChurnRiskList = z.infer<typeof churnRiskListSchema>;
export type ChurnRiskCustomer = ChurnRiskList["customers"][number];
export type ChurnContact = z.infer<typeof churnContactSchema>;
