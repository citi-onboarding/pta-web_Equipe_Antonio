import { z } from "zod";

const cents = z.number().int().safe().nonnegative();

export const orderImportSchema = z.object({
  orderId: z.uuid(),
  lines: z.array(
    z.object({
      lineNumber: z.number().int().positive(),
      printedText: z.string().nullable(),
      productCode: z.string().nullable(),
      quantity: z.number().int().positive().nullable(),
      unit: z.string().nullable(),
      erpUnitPriceCents: cents.nullable(),
      printedUnitPriceCents: cents.nullable(),
      status: z.enum(["matched", "needs_review", "not_found"]),
      decision: z.enum(["included", "excluded"]).nullable(),
      decidedProductCode: z.string().nullable(),
    }),
  ),
  /** The stored review of the lines; not current once the items change. */
  review: z
    .object({ reviewedAt: z.iso.datetime(), current: z.boolean() })
    .nullable(),
});

export type OrderImport = z.infer<typeof orderImportSchema>;
