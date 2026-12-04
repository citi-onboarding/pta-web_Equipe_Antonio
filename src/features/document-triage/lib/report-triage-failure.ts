import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { reportError } from "@/shared/lib/report-error";

/** Answers the screens explain by themselves: nothing is wrong to look into. */
const expectedStatuses = new Set([400, 401, 403, 404, 413, 415, 429, 503]);

export type TriageOperation = "upload" | "list" | "detail" | "download";

/**
 * Reports an unexpected failure without anything from the document. The
 * original error stays here: its body, URL or Zod issues can hold a file name,
 * personal data or the result text.
 */
export function reportTriageFailure(operation: TriageOperation, error: Error) {
  const status =
    error instanceof ApiError || error instanceof ApiContractError
      ? error.status
      : undefined;

  if (error instanceof ApiError && expectedStatuses.has(error.status)) return;

  void reportError(new Error(`Document triage ${operation} failed`), {
    operation,
    kind: error.name,
    status,
  });
}
