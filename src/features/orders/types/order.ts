import { z } from "zod";

const cents = z.number().int().safe();

export const orderItemSchema = z.object({
  productCode: z.string(),
  description: z.string(),
  unit: z.string(),
  quantity: z.number().int(),
  unitPriceCents: cents,
  subtotalCents: cents,
  needsReview: z.boolean(),
});

export const orderSchema = z.object({
  id: z.uuid(),
  status: z.enum([
    "DRAFT",
    "SENDING",
    "SENT",
    "SEND_ERROR",
    "CREDIT_BLOCKED",
    "AWAITING_FINANCE",
    "APPROVED",
    "REJECTED",
  ]),
  customer: z.object({ code: z.string(), companyName: z.string() }),
  items: z.array(orderItemSchema),
  totalCents: cents,
  credit: z.object({
    availableCents: cents,
    exceedsCents: cents.min(0),
  }),
});

export const productSearchSchema = z.object({
  products: z.array(
    z.object({
      code: z.string(),
      description: z.string(),
      unit: z.string(),
      listPriceCents: cents,
    }),
  ),
});

export type Order = z.infer<typeof orderSchema>;
export type OrderItem = Order["items"][number];
export type ProductSearch = z.infer<typeof productSearchSchema>;
export type Product = ProductSearch["products"][number];
