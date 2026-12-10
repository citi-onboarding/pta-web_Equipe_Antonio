import { z } from "zod";

import { instant } from "./triage-instant";

/**
 * Shapes of the document forward routes, mirrored from the pta-api
 * `openapi.json` of the back `develop` at `b021528` (back #61 merged, S3-18).
 */
export const forwardDestinationSchema = z.enum(["FINANCE", "MANAGER"]);
export const forwardBoxSchema = z.enum(["received", "sent"]);

export const forwardDestinationLabels = {
  FINANCE: "Financeiro",
  MANAGER: "Gerente",
} as const;

export const forwarderRoleLabels = {
  SELLER: "Vendedor",
  MANAGER: "Gerente",
} as const;

export const documentForwardSchema = z.object({
  documentId: z.uuid(),
  destination: forwardDestinationSchema,
  summary: z.string().nullable(),
  forwardedAt: instant,
  forwardedBy: z.object({ role: z.enum(["SELLER", "MANAGER"]) }),
});

export const forwardStateSchema = z.object({
  canForward: z.boolean(),
  forward: z
    .object({ destination: forwardDestinationSchema, forwardedAt: instant })
    .nullable(),
});

export const forwardListItemSchema = documentForwardSchema.extend({
  fileName: z.string(),
  fileAvailable: z.boolean(),
});

export const forwardListSchema = z.object({
  items: z.array(forwardListItemSchema),
  page: z.int().positive(),
  totalPages: z.int().nonnegative(),
});

export type ForwardDestination = z.output<typeof forwardDestinationSchema>;
export type ForwardBox = z.output<typeof forwardBoxSchema>;
export type ForwardReaderRole = "SELLER" | "MANAGER" | "FINANCE" | "ADMIN";
export type DocumentForward = z.output<typeof documentForwardSchema>;
export type ForwardState = z.output<typeof forwardStateSchema>;
export type ForwardList = z.output<typeof forwardListSchema>;
export type ForwardListItem = ForwardList["items"][number];
