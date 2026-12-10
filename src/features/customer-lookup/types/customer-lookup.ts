import { z } from "zod";

import { parseAbsolute } from "@/shared/lib/datetime";

const centsSchema = z.number().int();
const civilDateSchema = z.iso.date();
// Only what the screen can format: `parseAbsolute` needs seconds and takes at
// most three fraction digits.
const dateTimeSchema = z.iso.datetime({ offset: true }).refine((value) => {
  try {
    parseAbsolute(value);
    return true;
  } catch {
    return false;
  }
});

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

export const customerTitleSchema = z.object({
  number: z.number().int(),
  amountCents: centsSchema,
  issuedOn: civilDateSchema,
  dueOn: civilDateSchema,
  paidOn: civilDateSchema.nullable(),
});

const commonRecordSchema = customerSummarySchema.extend({
  segment: z.string(),
  titles: z.array(customerTitleSchema),
  asOf: civilDateSchema,
  dataAsOf: dateTimeSchema.nullable(),
});

export const fullRecordSchema = commonRecordSchema
  .extend({
    access: z.literal("FULL"),
    creditLimitCents: centsSchema,
    openCents: centsSchema,
    overdueCents: centsSchema,
    availableCents: centsSchema,
    overdueReceivables: z.array(overdueReceivableSchema),
    newOrder: z.object({
      allowed: z.boolean(),
      reasons: z.array(newOrderReasonSchema),
    }),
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

const formerSellerRecordSchema = commonRecordSchema.extend({
  access: z.literal("FORMER_SELLER"),
  creditLimitCents: z.null(),
  openCents: z.null(),
  overdueCents: z.null(),
  availableCents: z.null(),
  overdueReceivables: z.null(),
  newOrder: z.null(),
});

export const customerRecordSchema = z.discriminatedUnion("access", [
  fullRecordSchema,
  formerSellerRecordSchema,
]);

// As in the API, a refresh answers either record: the ERP may have moved the
// customer to another seller while it ran (S3-13 T10).
const refreshedAt = { refreshedAt: dateTimeSchema };
export const refreshedCustomerRecordSchema = z.discriminatedUnion("access", [
  fullRecordSchema.safeExtend(refreshedAt),
  formerSellerRecordSchema.extend(refreshedAt),
]);

const problemBase = "https://node-boilerplate.dev/problems/";

export const refreshTooSoonProblemSchema = z.object({
  type: z.literal(`${problemBase}customer-refresh-too-soon`),
  retryAfter: z.number().int().min(1).max(120),
});

export const refreshUnavailableProblemSchema = z.object({
  type: z.literal(`${problemBase}customer-refresh-unavailable`),
  record: customerRecordSchema,
});

export type CustomerStatus = z.infer<typeof customerStatusSchema>;
export type CustomerSummary = z.infer<typeof customerSummarySchema>;
export type CustomerListItem = z.infer<typeof customerListItemSchema>;
export type CustomerSearchResult = z.infer<typeof customerSearchResultSchema>;
export type CustomerRecentResult = z.infer<typeof customerRecentResultSchema>;
export type OverdueReceivable = z.infer<typeof overdueReceivableSchema>;
export type NewOrderReason = z.infer<typeof newOrderReasonSchema>;
export type CustomerTitle = z.infer<typeof customerTitleSchema>;
export type CustomerRecord = z.infer<typeof customerRecordSchema>;
export type CustomerRecordFull = z.infer<typeof fullRecordSchema>;
export type RefreshedCustomerRecord = z.infer<
  typeof refreshedCustomerRecordSchema
>;
