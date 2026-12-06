import { queryOptions } from "@tanstack/react-query";

import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";

import { listErpSyncRuns, RECENT_RUNS } from "../api/list-erp-sync-runs";

export const erpSyncRunsQueryKey = ["erp-sync-runs", RECENT_RUNS] as const;

export function erpSyncRunsQueryOptions(client: ApiClient) {
  return queryOptions({
    queryKey: erpSyncRunsQueryKey,
    queryFn: ({ signal }) => listErpSyncRuns(client, signal),
    retry: (failures, error) =>
      failures < 1 &&
      !(error instanceof ApiError && [401, 403].includes(error.status)),
  });
}
