import { z } from "zod";

export const customerStatusSchema = z.unknown();
export const customerSummarySchema = z.unknown();
export const customerSearchResultSchema = z.unknown();
export const overdueReceivableSchema = z.unknown();
export const newOrderReasonSchema = z.unknown();
export const customerRecordSchema = z.unknown();

export type CustomerStatus = z.infer<typeof customerStatusSchema>;
export type CustomerSummary = z.infer<typeof customerSummarySchema>;
export type CustomerSearchResult = z.infer<typeof customerSearchResultSchema>;
export type OverdueReceivable = z.infer<typeof overdueReceivableSchema>;
export type NewOrderReason = z.infer<typeof newOrderReasonSchema>;
export type CustomerRecord = z.infer<typeof customerRecordSchema>;
