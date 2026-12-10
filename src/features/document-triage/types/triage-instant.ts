import { z } from "zod";

import { parseAbsolute } from "@/shared/lib/datetime";

/** A date-time with a timezone, kept as an absolute instant. */
export const instant = z.string().transform((value, context) => {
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
