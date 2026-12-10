import { z } from "zod";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import {
  refreshTooSoonProblemSchema,
  refreshUnavailableProblemSchema,
} from "../types/customer-lookup";
import type { CustomerRecord } from "../types/customer-lookup";

const unavailableTypeSchema = z.object({
  type: refreshUnavailableProblemSchema.shape.type,
});

export type RefreshFailure =
  /** The server asks to wait before refreshing this customer again. */
  | { kind: "wait"; minutes: number }
  /** The ERP cannot be used now; the server sent the record it keeps. */
  | { kind: "stored"; record: CustomerRecord }
  /** The record on screen may be wrong: only reading it again can tell. */
  | { kind: "reread" }
  | { kind: "failed" };

export function refreshFailure(error: Error): RefreshFailure {
  if (error instanceof ApiContractError) return { kind: "reread" };
  if (!(error instanceof ApiError)) return { kind: "failed" };
  if (error.status === 403 || error.status === 404) return { kind: "reread" };
  if (error.status === 429) {
    const problem = refreshTooSoonProblemSchema.safeParse(error.body);
    if (problem.success)
      return {
        kind: "wait",
        minutes: Math.ceil(problem.data.retryAfter / 60),
      };
  }
  // A 503 of another type, such as a gateway's, says nothing about the record.
  if (
    error.status === 503 &&
    unavailableTypeSchema.safeParse(error.body).success
  ) {
    const problem = refreshUnavailableProblemSchema.safeParse(error.body);
    return problem.success
      ? { kind: "stored", record: problem.data.record }
      : { kind: "reread" };
  }
  return { kind: "failed" };
}
