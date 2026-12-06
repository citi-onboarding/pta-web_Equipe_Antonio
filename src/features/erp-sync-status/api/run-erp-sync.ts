import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";

import {
  erpSyncRunResultSchema,
  type ErpSyncRunOutcome,
} from "../types/erp-sync-run";

/** A round answers only when it ends, far beyond the client's 10 s default. */
export const RUN_TIMEOUT_MS = 5 * 60_000;

function fromResult(
  result: ReturnType<typeof erpSyncRunResultSchema.parse>,
): ErpSyncRunOutcome {
  switch (result.status) {
    case "cooling_down":
      return { kind: "cooling_down", until: result.until ?? null };
    case "failed":
      return { kind: "failed", failureKind: result.kind ?? null };
    default:
      return { kind: result.status };
  }
}

/**
 * Runs one synchronization round (`POST /api/v1/erp-sync/run`). 409 and 502
 * carry a round result too; 403 means the user is not an administrator. Any
 * other failure is thrown, and a 401 ends the session in the client.
 */
export async function runErpSync(
  client: ApiClient,
): Promise<ErpSyncRunOutcome> {
  try {
    return fromResult(
      await client.request("/api/v1/erp-sync/run", {
        method: "POST",
        schema: erpSyncRunResultSchema,
        timeoutMs: RUN_TIMEOUT_MS,
      }),
    );
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 409 || error.status === 502) {
      const result = erpSyncRunResultSchema.safeParse(error.body);
      if (result.success) return fromResult(result.data);
    }
    throw error;
  }
}
