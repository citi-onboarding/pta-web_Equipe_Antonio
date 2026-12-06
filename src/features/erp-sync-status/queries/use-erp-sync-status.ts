import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";
import { env } from "@/shared/lib/env/env";

import { getErpSyncStatus } from "../api/get-erp-sync-status";
import { isSyncOverdue, overdueAt } from "../lib/sync-overdue";

const pollingInterval = 5 * 60_000;

/** The header badge's status query, read again after a manual round. */
export const erpSyncStatusQueryKey = ["erp-sync-status"] as const;

/** The parts of the query state that tell when the API last answered. */
type StatusCheck = {
  data?: { lastSucceededAt: number | null };
  dataUpdatedAt: number;
  error: unknown;
  errorUpdatedAt: number;
};

function subscribeToTabVisibility(notify: () => void) {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}

function isTabVisible() {
  return document.visibilityState !== "hidden";
}

function isStatusUnauthorized(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

/** When the API last answered: with valid status or, while failing, an error. */
function lastCheckedAt(check: StatusCheck) {
  return check.error === null
    ? check.dataUpdatedAt
    : Math.max(check.dataUpdatedAt, check.errorUpdatedAt);
}

/** The instant the shown timestamp becomes late, until an answer after it arrives. */
function unconfirmedOverdueAt(check: StatusCheck, syncIntervalMinutes: number) {
  const lastSucceededAt = check.data?.lastSucceededAt ?? null;
  if (lastSucceededAt === null) return null;
  const due = overdueAt(lastSucceededAt, syncIntervalMinutes);
  return lastCheckedAt(check) < due ? due : null;
}

export function useErpSyncStatus(
  client: ApiClient,
  syncIntervalMinutes: number = env.VITE_ERP_SYNC_INTERVAL_MINUTES,
) {
  const tabVisible = useSyncExternalStore(
    subscribeToTabVisibility,
    isTabVisible,
  );

  const result = useQuery({
    queryKey: erpSyncStatusQueryKey,
    queryFn: ({ signal }) => getErpSyncStatus(client, signal),
    // The app clears the query cache on session transitions. Keep a 401 across remounts within the current session.
    gcTime: Infinity,
    enabled: (query) => !isStatusUnauthorized(query.state.error),
    // A remount or a return to the tab asks again after one polling interval, or once the shown timestamp has become late since the last answer.
    staleTime: (query) => {
      const due = unconfirmedOverdueAt(query.state, syncIntervalMinutes);
      return due === null
        ? pollingInterval
        : Math.min(pollingInterval, due - query.state.dataUpdatedAt);
    },
    // Poll every five minutes, and ask at the instant the shown timestamp becomes late.
    refetchInterval: (query) => {
      if (!tabVisible) return false;
      const due = unconfirmedOverdueAt(query.state, syncIntervalMinutes);
      const remaining = due === null ? pollingInterval : due - Date.now();
      return remaining > 0
        ? Math.min(pollingInterval, remaining)
        : pollingInterval;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: (failures, error) => failures < 1 && !isStatusUnauthorized(error),
  });
  const timestamp = isStatusUnauthorized(result.error)
    ? null
    : (result.data?.lastSucceededAt ?? null);

  return {
    timestamp,
    isPending: result.isPending,
    hasError: result.error !== null,
    // Late only after an answer from past the limit: valid status, or a failure while the last timestamp is still the one shown.
    overdue: isSyncOverdue(
      timestamp,
      lastCheckedAt(result),
      syncIntervalMinutes,
    ),
  };
}
