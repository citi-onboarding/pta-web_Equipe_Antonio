import { z } from "zod";

import { forwardDestinationSchema } from "./document-forward";
import { instant } from "./triage-instant";

/**
 * Shapes of the document triage routes, mirrored from the pta-api
 * `openapi.json` on `develop` at `cd8cb9a` (S2-13).
 */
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
  /** Only an `other` document carries it (S3-18); older results do not. */
  forwarding: z
    .object({
      summary: z.string().nullable(),
      suggestedDestination: forwardDestinationSchema.nullable(),
    })
    .nullable()
    .optional(),
});

export const documentTriageListSchema = z.object({
  items: z.array(summarySchema),
  page: z.int().positive(),
  totalPages: z.int().nonnegative(),
});

export type DocumentTriageResult = z.output<typeof documentTriageResultSchema>;
export type DocumentTriageList = z.output<typeof documentTriageListSchema>;
export type DocumentTriageSummary = DocumentTriageList["items"][number];
