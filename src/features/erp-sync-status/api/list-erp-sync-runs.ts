import type { ApiClient } from "@/shared/lib/api/create-client";

import { erpSyncRunListSchema } from "../types/erp-sync-run";

export const RECENT_RUNS = 10;

/** The latest runs, newest first (`GET /api/v1/erp-sync/runs`). */
export function listErpSyncRuns(client: ApiClient, signal?: AbortSignal) {
  return client.request("/api/v1/erp-sync/runs", {
    method: "GET",
    schema: erpSyncRunListSchema,
    params: { page: 1, pageSize: RECENT_RUNS },
    signal,
  });
}
