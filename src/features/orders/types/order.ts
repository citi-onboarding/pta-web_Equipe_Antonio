import { z } from "zod";

import { parseAbsolute } from "@/shared/lib/datetime";

export const orderTimestampSchema = z.iso
  .datetime({ offset: true })
  .transform((value, context) => {
    // The shared parser uses millisecond precision.
    const timestamp = value.replace(/(\.\d{3})\d+(?=Z|[+-])/, "$1");
    try {
      parseAbsolute(timestamp);
      return timestamp;
    } catch {
      context.addIssue({
        code: "custom",
        message: "Expected a valid order timestamp.",
      });
      return z.NEVER;
    }
  });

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

export const orderStatusSchema = z.enum([
  "DRAFT",
  "SENDING",
  "SENT",
  "SEND_ERROR",
  "CREDIT_BLOCKED",
  "AWAITING_FINANCE",
  "APPROVED",
  "REJECTED",
]);

export const orderSchema = z.object({
  id: z.uuid(),
  status: orderStatusSchema,
  customer: z.object({ code: z.string(), companyName: z.string() }),
  items: z.array(orderItemSchema),
  totalCents: cents,
  credit: z.object({
    availableCents: cents,
    exceedsCents: cents.min(0),
  }),
});

export const orderSummarySchema = orderSchema
  .pick({
    id: true,
    customer: true,
    totalCents: true,
    status: true,
  })
  .extend({
    seller: z.string(),
    createdAt: orderTimestampSchema,
    erpOrderNumber: z.number().int().nullable(),
  });

export const orderListSchema = z.object({
  orders: z.array(orderSummarySchema),
  page: z.number().int().min(1),
  totalPages: z.number().int().min(0),
});

export const orderStatusChangeSchema = z.object({
  fromStatus: orderStatusSchema.nullable(),
  toStatus: orderStatusSchema,
  changedBy: z.object({
    name: z.string().nullable(),
    role: z.enum(["SELLER", "MANAGER", "FINANCE", "ADMIN"]),
  }),
  changedAt: orderTimestampSchema,
  note: z.string().nullable(),
});

export const orderReturnedSchema = z.object({ status: z.literal("DRAFT") });

export const orderDetailSchema = orderSchema.extend({
  credit: orderSchema.shape.credit
    .extend({
      source: z.enum(["erp", "synced"]).optional(),
    })
    .nullable(),
  canReturnToDraft: z.boolean().default(false),
  history: z.array(orderStatusChangeSchema),
  // Optional so a back-end that does not send them yet keeps the order screen.
  erpOrderNumber: z.number().int().positive().nullable().optional(),
  isOwner: z.boolean().optional(),
  // Only the server decides whether orders are sent (ERP_ORDER_WRITES): a
  // back-end that does not say so yet does not send them.
  submissionEnabled: z.boolean().default(false),
});

export type OrderStatus = z.infer<typeof orderStatusSchema>;
export type OrderSummary = z.infer<typeof orderSummarySchema>;
export type OrderList = z.infer<typeof orderListSchema>;
export type OrderStatusChange = z.infer<typeof orderStatusChangeSchema>;
export type OrderReturned = z.infer<typeof orderReturnedSchema>;
export type OrderDetail = z.infer<typeof orderDetailSchema>;
export type CreditSource = NonNullable<OrderDetail["credit"]>["source"];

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
