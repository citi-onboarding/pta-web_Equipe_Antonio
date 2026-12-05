import { z } from "zod";

import { parseAbsolute } from "@/shared/lib/datetime";

/**
 * Shapes of the document triage routes, mirrored from the pta-api
 * `openapi.json` on `develop` at `cd8cb9a` (S2-13).
 */
const instant = z.string().transform((value, context) => {
  const normalized = value.toUpperCase().replace(/(\.\d{3})\d+(?=[Z+-])/, "$1");

  try {
    return parseAbsolute(normalized);
  } catch {
    context.addIssue({
      code: "custom",
      message: "Expected a valid date-time with a timezone.",
    });
    return z.NEVER;
  }
});

const customerSchema = z.object({ code: z.string(), companyName: z.string() });

const summarySchema = z.object({
  id: z.uuid(),
  fileName: z.string(),
  createdAt: instant,
  status: z.enum(["classified", "unreadable", "failed"]),
  documentType: z.enum(["order", "contract", "other"]).nullable(),
  customer: customerSchema.nullable(),
});

export const documentTriageResultSchema = summarySchema.extend({
  reason: z.string().nullable(),
  customerOptions: z.array(customerSchema.extend({ cnpj: z.string() })),
  observations: z.array(z.string()),
  steps: z.array(z.object({ kind: z.string(), summary: z.string() })),
});

export const documentTriageListSchema = z.object({
  items: z.array(summarySchema),
  page: z.int().positive(),
  totalPages: z.int().nonnegative(),
});

export type DocumentTriageResult = z.output<typeof documentTriageResultSchema>;
export type DocumentTriageList = z.output<typeof documentTriageListSchema>;
export type DocumentTriageSummary = DocumentTriageList["items"][number];
