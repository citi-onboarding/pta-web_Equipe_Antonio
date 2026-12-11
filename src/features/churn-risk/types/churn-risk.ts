import { z } from "zod";

import { parseAbsolute } from "@/shared/lib/datetime";

const cents = z.number().int().refine(Number.isSafeInteger);
const count = z.number().int().nonnegative().refine(Number.isSafeInteger);
const civilDate = z.iso.date();

/** A contact time that the shared parser can read, trimmed to milliseconds. */
const contactTimestamp = z.iso
  .datetime({ offset: true })
  .transform((value, context) => {
    const timestamp = value.replace(/(\.\d{3})\d+(?=Z|[+-])/, "$1");
    try {
      parseAbsolute(timestamp);
      return timestamp;
    } catch {
      context.addIssue({
        code: "custom",
        message: "Expected a valid contact timestamp.",
      });
      return z.NEVER;
    }
  });

export const churnContactSchema = z.object({
  customerCode: z.string().min(1),
  contactedAt: contactTimestamp,
});

/** The answer to an unmark: the customer no longer has a contact shown. */
export const churnContactClearedSchema = z.object({
  customerCode: z.string().min(1),
  contactedAt: z.null(),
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
      seller: z.string(),
      segment: z.string(),
      band: z.enum(["high", "medium"]),
      mainReason: z.string().min(1),
      lastPurchaseOn: civilDate.nullable(),
      revenue12mCents: cents,
      contactedAt: contactTimestamp.nullable(),
    }),
  ),
});

export type ChurnRiskList = z.infer<typeof churnRiskListSchema>;
export type ChurnRiskCustomer = ChurnRiskList["customers"][number];
export type ChurnContact = z.infer<typeof churnContactSchema>;
export type ChurnContactCleared = z.infer<typeof churnContactClearedSchema>;
