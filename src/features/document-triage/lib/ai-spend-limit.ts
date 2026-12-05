import { ApiError } from "@/shared/lib/api/errors";

// The detail the API sends with the 503 for the AI spend limit. Its other 503s
// (no model key, run governance off) and a proxy's 503 say something else.
const spendLimitDetail = "Limite de uso da IA atingido";

/** A 503 that comes from the AI spend limit, not from an unavailable service. */
export function isAiSpendLimit(error: Error): boolean {
  if (!(error instanceof ApiError) || error.status !== 503) return false;
  const body: unknown = error.body;
  return (
    typeof body === "object" &&
    body !== null &&
    "detail" in body &&
    body.detail === spendLimitDetail
  );
}
