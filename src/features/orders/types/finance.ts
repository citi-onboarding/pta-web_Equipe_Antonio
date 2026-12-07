import { z } from "zod";

import { orderTimestampSchema } from "./order";
import { customerBlockReasonSchema } from "./order-submission";

export const justificationLimits = { min: 10, max: 500 } as const;
export const authorizedByMaxLength = 120;

const cents = z.number().int().safe();

export const financeQueueSchema = z.object({
  orders: z.array(
    z.object({
      id: z.uuid(),
      customer: z.object({ code: z.string(), companyName: z.string() }),
      seller: z.string(),
      totalCents: cents.min(0),
      // Negative when the customer already owes more than the limit.
      availableCents: cents,
      exceedsCents: cents.min(0),
      justification: z.string(),
      forwardedAt: orderTimestampSchema,
    }),
  ),
});

export const orderAwaitingFinanceSchema = z.object({
  status: z.literal("AWAITING_FINANCE"),
});

export const orderRejectedSchema = z.object({ status: z.literal("REJECTED") });

export const approvalNotEligibleSchema = z.object({
  reasons: z
    .array(
      z.enum([...customerBlockReasonSchema.options, "CUSTOMER_TRANSFERRED"]),
    )
    .min(1),
});

export type FinanceQueue = z.infer<typeof financeQueueSchema>;
export type FinanceQueueOrder = FinanceQueue["orders"][number];
export type ApprovalBlockReason = z.infer<
  typeof approvalNotEligibleSchema
>["reasons"][number];
export type OrderAwaitingFinance = z.infer<typeof orderAwaitingFinanceSchema>;
export type OrderRejected = z.infer<typeof orderRejectedSchema>;
