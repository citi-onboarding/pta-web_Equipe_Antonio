import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";

import { getErpSyncStatus } from "../api/get-erp-sync-status";

const pollingInterval = 5 * 60_000;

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

export function useErpSyncStatus(client: ApiClient) {
  const tabVisible = useSyncExternalStore(
    subscribeToTabVisibility,
    isTabVisible,
  );

  const { data, error, isPending } = useQuery({
    queryKey: ["erp-sync-status"],
    queryFn: ({ signal }) => getErpSyncStatus(client, signal),
    // The app clears the query cache on session transitions. Keep a 401 across remounts within the current session.
    gcTime: Infinity,
    enabled: (query) => !isStatusUnauthorized(query.state.error),
    refetchInterval: tabVisible ? pollingInterval : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: (failures, error) => failures < 1 && !isStatusUnauthorized(error),
  });

  return {
    timestamp: isStatusUnauthorized(error)
      ? null
      : (data?.lastSucceededAt ?? null),
    isPending,
    hasError: error !== null,
  };
}
