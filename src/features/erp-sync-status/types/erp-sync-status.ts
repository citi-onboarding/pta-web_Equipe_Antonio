import { z } from "zod";

import { parseAbsolute } from "@/shared/lib/datetime";

export const syncInstant = z
  .string()
  .transform((value, context) => {
    const normalized = value
      .toUpperCase()
      .replace(/(\.\d{3})\d+(?=[Z+-])/, "$1");

    try {
      return parseAbsolute(normalized);
    } catch {
      context.addIssue({
        code: "custom",
        message: "Expected a valid date-time with a timezone.",
      });
      return z.NEVER;
    }
  })
  .nullable();

export const erpSyncStatusSchema = z.object({
  lastSucceededAt: syncInstant,
  lastAttemptAt: syncInstant,
  lastOutcome: z.enum(["completed", "interrupted", "failed"]).nullable(),
  lastFailureKind: z.string().nullable(),
  cooldownUntil: syncInstant,
});
