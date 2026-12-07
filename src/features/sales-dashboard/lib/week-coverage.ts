import { z } from "zod";

import { ApiError } from "@/shared/lib/api/errors";
import type { CivilDate } from "@/shared/lib/civil-date";

/** The sample source's answer for a week before its coverage. */
export class WeekNotCoveredError extends Error {
  constructor(readonly weekStart: CivilDate) {
    super(`No data for the week of ${weekStart}.`);
    this.name = "WeekNotCoveredError";
  }
}

/** The sample source's answer for a month outside its coverage. */
export class MonthNotCoveredError extends Error {
  constructor(month: string) {
    super(`No data for the month of ${month}.`);
    this.name = "MonthNotCoveredError";
  }
}

// Only the stable `reason` member decides, never the `detail` text
// (decision of 2026-11-29). Other Problem Details members are ignored.
const notCoveredProblemSchema = z.object({ reason: z.literal("not_covered") });

/**
 * True when the selected week has no data: the API refused it with a 400
 * whose reason is `not_covered`, or the sample source refused it.
 */
export function isWeekNotCovered(error: Error): boolean {
  if (error instanceof WeekNotCoveredError) return true;
  return (
    error instanceof ApiError &&
    error.status === 400 &&
    notCoveredProblemSchema.safeParse(error.body).success
  );
}

export function isNotCovered(error: Error): boolean {
  return error instanceof MonthNotCoveredError || isWeekNotCovered(error);
}
