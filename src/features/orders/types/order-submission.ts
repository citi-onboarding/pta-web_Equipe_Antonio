import { z } from "zod";

export const orderSentSchema = z.object({
  status: z.literal("SENT"),
  erpOrderNumber: z.number().int().positive(),
  valuesChanged: z.boolean(),
});

const cents = z.number().int().safe();

export const customerBlockReasonSchema = z.enum([
  "OVERDUE_RECEIVABLES",
  "CUSTOMER_BLOCKED",
  "CUSTOMER_INACTIVE",
  "CUSTOMER_NOT_FOUND",
]);

const blockCreditSchema = z.object({
  availableCents: cents,
  totalCents: cents.min(0),
  exceedsCents: cents.min(0),
});

export const submitBlockedSchema = z.union([
  z.object({
    reasons: z
      .array(
        z.enum([
          "CREDIT_LIMIT",
          ...customerBlockReasonSchema.exclude(["CUSTOMER_NOT_FOUND"]).options,
        ]),
      )
      .min(1),
    credit: blockCreditSchema,
  }),
  z.object({
    reasons: z.array(z.literal("CUSTOMER_NOT_FOUND")).min(1),
    credit: z.null(),
  }),
]);

export const retryNotEligibleSchema = z.object({
  reasons: z.array(customerBlockReasonSchema).min(1),
});

export const pricesChangedSchema = z.object({
  items: z.array(
    z.object({
      productCode: z.string(),
      oldUnitPriceCents: cents.min(0),
      newUnitPriceCents: cents.min(0),
    }),
  ),
  newTotalCents: cents.min(0),
});

export const erpRefusalSchema = z.object({
  detail: z.string().min(1),
  // The products the ERP refused, marked in their lines.
  productCodes: z.array(z.string()).optional(),
});

export type OrderSent = z.infer<typeof orderSentSchema>;
export type BlockCredit = z.infer<typeof blockCreditSchema>;
export type CustomerBlockReason = z.infer<typeof customerBlockReasonSchema>;
export type BlockReason = CustomerBlockReason | "CREDIT_LIMIT";
export type PriceChange = z.infer<typeof pricesChangedSchema>["items"][number];
