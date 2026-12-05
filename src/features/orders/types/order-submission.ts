import { z } from "zod";

export const orderSentSchema = z.object({
  status: z.literal("SENT"),
  erpOrderNumber: z.number().int().positive(),
  valuesChanged: z.boolean(),
});

export type OrderSent = z.infer<typeof orderSentSchema>;
