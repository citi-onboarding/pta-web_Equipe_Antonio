import { z } from "zod";

const centsSchema = z.number().int();
const civilDateSchema = z.iso.date();

export const customerStatusSchema = z.enum(["ATIVO", "BLOQUEADO", "INATIVO"]);

export const customerSummarySchema = z.object({
  code: z.string(),
  companyName: z.string(),
  cnpj: z.string(),
  city: z.string(),
  state: z.string(),
  seller: z.string(),
  status: customerStatusSchema,
});

const customerListItemSchema = customerSummarySchema.extend({
  hasOverdue: z.boolean(),
});

export const customerSearchResultSchema = z.object({
  customers: z.array(customerListItemSchema).max(20),
});

export const customerRecentResultSchema = z.object({
  customers: z.array(customerListItemSchema).max(5),
});

export const overdueReceivableSchema = z.object({
  number: z.number().int(),
  amountCents: centsSchema,
  dueOn: civilDateSchema,
  daysOverdue: z.number().int(),
});

export const newOrderReasonSchema = z.enum([
  "OVERDUE_RECEIVABLES",
  "CUSTOMER_BLOCKED",
  "CUSTOMER_INACTIVE",
]);

export const customerRecordSchema = customerSummarySchema
  .extend({
    segment: z.string(),
    creditLimitCents: centsSchema,
    openCents: centsSchema,
    overdueCents: centsSchema,
    availableCents: centsSchema,
    overdueReceivables: z.array(overdueReceivableSchema),
    newOrder: z.object({
      allowed: z.boolean(),
      reasons: z.array(newOrderReasonSchema),
    }),
    asOf: civilDateSchema,
  })
  .superRefine((record, context) => {
    const expectedReasons: z.infer<typeof newOrderReasonSchema>[] = [];
    if (record.overdueReceivables.length > 0) {
      expectedReasons.push("OVERDUE_RECEIVABLES");
    }
    if (record.status === "BLOQUEADO") {
      expectedReasons.push("CUSTOMER_BLOCKED");
    }
    if (record.status === "INATIVO") {
      expectedReasons.push("CUSTOMER_INACTIVE");
    }

    const reasons = record.newOrder.reasons;
    if (
      reasons.length !== expectedReasons.length ||
      reasons.some((reason, index) => reason !== expectedReasons[index])
    ) {
      context.addIssue({
        code: "custom",
        path: ["newOrder", "reasons"],
        message:
          "Order reasons must match customer status and overdue titles in contract order.",
      });
    }
    if (record.newOrder.allowed !== (reasons.length === 0)) {
      context.addIssue({
        code: "custom",
        path: ["newOrder", "allowed"],
        message:
          "Orders must be allowed exactly when no restriction reason is present.",
      });
    }
  });

export type CustomerStatus = z.infer<typeof customerStatusSchema>;
export type CustomerSummary = z.infer<typeof customerSummarySchema>;
export type CustomerListItem = z.infer<typeof customerListItemSchema>;
export type CustomerSearchResult = z.infer<typeof customerSearchResultSchema>;
export type CustomerRecentResult = z.infer<typeof customerRecentResultSchema>;
export type OverdueReceivable = z.infer<typeof overdueReceivableSchema>;
export type NewOrderReason = z.infer<typeof newOrderReasonSchema>;
export type CustomerRecord = z.infer<typeof customerRecordSchema>;
