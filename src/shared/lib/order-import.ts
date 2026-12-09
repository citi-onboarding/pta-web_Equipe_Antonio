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
    }),
  ),
});

export type OrderImport = z.infer<typeof orderImportSchema>;
